"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Link2,
  Loader2,
  Tag,
  Wand2,
} from "lucide-react";
import { createWish, updateWish } from "@/app/(app)/wish/actions";
import CategoryIcon from "@/components/ui/CategoryIcon";
import PhotoUploadField from "@/components/wishes/PhotoUploadField";
import PriorityPicker from "@/components/wishes/PriorityPicker";
import { extractStoreDomain, trackEvent } from "@/lib/analytics";
import { createClient } from "@/lib/supabase/client";
import {
  WISH_IMAGES_BUCKET,
  extractWishImageStoragePath,
} from "@/lib/storage";
import { getSafeExternalUrl } from "@/lib/wishes";
import {
  DEFAULT_WISH_PRIORITY,
  SUPPORTED_CURRENCIES,
  getCurrencySymbol,
  wishFormSchema,
  type WishFormValues,
} from "@/lib/validations/wish";
import type { LinkPreviewData } from "@/lib/link-preview";
import type { Category, Wish } from "@/types/database";

interface WishFormProps {
  mode: "create" | "edit";
  categories: Category[];
  defaultCurrency?: string;
  initialWish?: Wish;
  loadError?: string | null;
}

type PreviewStatus = "idle" | "loading" | "success" | "error";

const FRIENDLY_PREVIEW_ERROR =
  "Couldn't read this link, please fill details manually.";
// Exceeds the route's maxDuration (30s) so primary (10s) + Microlink fallback (15s) can both finish
const LINK_PREVIEW_CLIENT_TIMEOUT_MS = 32000;

/**
 * Extracts a clean http(s) URL from a pasted string, supporting:
 * - Standard URLs ("https://www.amazon.in/dp/...")
 * - Bare domains without a scheme ("www.amazon.in/dp/..." -> "https://www.amazon.in/dp/...")
 * - Mobile app share snippets ("Sony WH-1000XM5 https://amzn.in/d/abc123")
 */
function extractCandidateUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const direct = getSafeExternalUrl(trimmed);
  if (direct) return direct;

  // Look for an embedded http(s):// URL inside shared text
  const embeddedMatch = trimmed.match(/https?:\/\/[^\s<>"']+/i);
  if (embeddedMatch) {
    const cleaned = embeddedMatch[0].replace(/[.,;:!?)\]]+$/, "");
    const embedded = getSafeExternalUrl(cleaned);
    if (embedded) return embedded;
  }

  // Allow bare hostnames like "www.flipkart.com/..." or "amzn.in/d/..."
  if (
    !/\s/.test(trimmed) &&
    /^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+([/:?#]|$)/.test(trimmed)
  ) {
    return getSafeExternalUrl(`https://${trimmed}`);
  }

  return null;
}

export default function WishForm({
  mode,
  categories,
  defaultCurrency = "INR",
  initialWish,
  loadError = null,
}: WishFormProps) {
  const router = useRouter();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [previewStatus, setPreviewStatus] = useState<PreviewStatus>("idle");
  const [previewMessage, setPreviewMessage] = useState<string | null>(null);
  const [suggestedLinkImage, setSuggestedLinkImage] = useState<string | null>(
    null
  );
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);

  // Track active link-preview fetch so newer pastes cancel older requests cleanly
  const abortControllerRef = useRef<AbortController | null>(null);
  // Prevent the synchronous onChange triggered right after onPaste from clearing the loading state
  const skipNextLinkChangeResetRef = useRef(false);
  // Track whether the user actually used link auto-fill on this form
  const usedAutofillRef = useRef(false);

  // Track photos uploaded during THIS form session (not yet saved to the database).
  // If the user replaces or removes a freshly uploaded photo before saving, we delete
  // the unused file immediately so we don't waste Supabase Storage.
  const sessionUploadedUrlsRef = useRef<Set<string>>(new Set());

  const isEdit = mode === "edit";
  const initialCurrency = (
    initialWish?.currency ||
    defaultCurrency ||
    "INR"
  ).toUpperCase();

  // Include a custom currency option if an existing wish uses one outside the preset list
  const currencyOptions = SUPPORTED_CURRENCIES.some(
    (c) => c.code === initialCurrency
  )
    ? SUPPORTED_CURRENCIES
    : [
      {
        code: initialCurrency,
        symbol: initialCurrency,
        label: initialCurrency,
      },
      ...SUPPORTED_CURRENCIES,
    ];

  const {
    register,
    control,
    handleSubmit,
    watch,
    getValues,
    setValue,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm<WishFormValues>({
    resolver: zodResolver(wishFormSchema),
    defaultValues: {
      name: initialWish?.name ?? "",
      description: initialWish?.description ?? "",
      link: initialWish?.link ?? "",
      price:
        initialWish?.price !== null && initialWish?.price !== undefined
          ? String(initialWish.price)
          : "",
      currency: initialCurrency,
      image_url: initialWish?.image_url ?? "",
      category_id: initialWish?.category_id ?? "",
      priority: initialWish?.priority ?? DEFAULT_WISH_PRIORITY,
    },
  });

  // Watch live field values for previews and helpers
  const linkValue = watch("link") ?? "";
  const currencyValue = watch("currency") || "INR";
  const descriptionValue = watch("description") ?? "";
  const nameValue = watch("name") ?? "";
  const categoryIdValue = watch("category_id") ?? "";
  const selectedCategory =
    categories.find((category) => category.id === categoryIdValue) ?? null;

  const hasLinkText = linkValue.trim().length > 0;
  const safePreviewUrl = extractCandidateUrl(linkValue);
  const currencySymbol = getCurrencySymbol(currencyValue);

  // Cancel any in-flight link preview request if the user navigates away
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  /**
   * Deletes an unsaved photo that was uploaded during this form session.
   * Never touches `initialWish.image_url` — the server action cleans that up
   * only after the database update succeeds.
   */
  async function cleanupUnsavedSessionUpload(url: string | null | undefined) {
    if (!url || !sessionUploadedUrlsRef.current.has(url)) return;

    sessionUploadedUrlsRef.current.delete(url);
    const storagePath = extractWishImageStoragePath(url);
    if (!storagePath) return;

    try {
      const supabase = createClient();
      await supabase.storage.from(WISH_IMAGES_BUCKET).remove([storagePath]);
    } catch {
      // Best-effort cleanup; ignore transient errors
    }
  }

  /**
   * Called after PhotoUploadField finishes uploading a new file to Storage.
   * Cleans up any previous unsaved session upload that was just replaced.
   */
  function handleUploadedNewFile(newPublicUrl: string) {
    const previousUrl = getValues("image_url").trim();
    if (previousUrl && previousUrl !== newPublicUrl) {
      void cleanupUnsavedSessionUpload(previousUrl);
    }
    sessionUploadedUrlsRef.current.add(newPublicUrl);
  }

  /**
   * Called when the user clicks "Use this image" from the link preview banner.
   */
  function handleUseSuggestedImage(suggestedUrl: string) {
    const previousUrl = getValues("image_url").trim();
    if (previousUrl && previousUrl !== suggestedUrl) {
      void cleanupUnsavedSessionUpload(previousUrl);
    }
    usedAutofillRef.current = true;
    setValue("image_url", suggestedUrl, {
      shouldDirty: true,
      shouldValidate: true,
    });
  }

  /**
   * Calls /api/link-preview and auto-fills name, description, and price
   * ONLY for fields that are currently empty. If an image is found, offers
   * a "Use this image" option in the Photo section.
   */
  async function fetchLinkDetails(targetUrl: string) {
    // Cancel any previous preview request
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    let didTimeout = false;
    const timeoutId = window.setTimeout(() => {
      didTimeout = true;
      controller.abort();
    }, LINK_PREVIEW_CLIENT_TIMEOUT_MS);

    setPreviewStatus("loading");
    setPreviewMessage("Fetching details...");
    setSuggestedLinkImage(null);

    try {
      const response = await fetch("/api/link-preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: targetUrl }),
        signal: controller.signal,
      });

      const payload = (await response.json().catch(() => null)) as {
        ok?: boolean;
        data?: LinkPreviewData;
        error?: string;
      } | null;

      if (abortControllerRef.current !== controller) {
        return;
      }

      if (!response.ok || !payload?.ok || !payload.data) {
        trackEvent("link_autofill_failed", {
          domain: extractStoreDomain(targetUrl),
        });
        setPreviewStatus("error");
        setPreviewMessage(payload?.error || FRIENDLY_PREVIEW_ERROR);
        return;
      }

      trackEvent("link_autofill_success", {
        domain: extractStoreDomain(targetUrl),
      });

      const data = payload.data;
      const filledFields: string[] = [];

      // Only fill fields that are still empty so we never overwrite what the user typed
      if (!getValues("name").trim() && data.title) {
        setValue("name", data.title, {
          shouldDirty: true,
          shouldValidate: true,
        });
        filledFields.push("name");
      }

      if (!getValues("description").trim() && data.description) {
        setValue("description", data.description, {
          shouldDirty: true,
          shouldValidate: true,
        });
        filledFields.push("description");
      }

      if (!getValues("price").trim() && data.price !== null) {
        setValue("price", String(data.price), {
          shouldDirty: true,
          shouldValidate: true,
        });
        filledFields.push("price");

        // Match detected currency if it's in our list and the user hasn't picked one yet
        if (
          data.currency &&
          !dirtyFields.currency &&
          currencyOptions.some((c) => c.code === data.currency)
        ) {
          setValue("currency", data.currency, { shouldDirty: true });
        }
      }

      // Offer the product image as a one-click "Use this image" option
      const foundImage = Boolean(data.image);
      if (data.image) {
        setSuggestedLinkImage(data.image);
      }

      if (filledFields.length > 0) {
        usedAutofillRef.current = true;
      }

      if (filledFields.length > 0 && foundImage) {
        setPreviewStatus("success");
        setPreviewMessage(
          `Auto-filled ${filledFields.join(", ")} and found a product photo below.`
        );
      } else if (filledFields.length > 0) {
        setPreviewStatus("success");
        setPreviewMessage(
          `Auto-filled ${filledFields.join(", ")} — feel free to edit anything.`
        );
      } else if (foundImage) {
        setPreviewStatus("success");
        setPreviewMessage(
          'Found a product photo! Click "Use this image" in the Photo section below.'
        );
      } else {
        setPreviewStatus("success");
        setPreviewMessage(
          "Link read! Kept your existing details since those fields were already filled."
        );
      }
    } catch (error) {
      // Ignore intentional aborts when a newer paste or unmount cancels an older request
      if (
        !didTimeout &&
        error instanceof DOMException &&
        error.name === "AbortError"
      ) {
        return;
      }
      if (abortControllerRef.current !== controller) {
        return;
      }
      trackEvent("link_autofill_failed", {
        domain: extractStoreDomain(targetUrl),
      });
      setPreviewStatus("error");
      setPreviewMessage(FRIENDLY_PREVIEW_ERROR);
    } finally {
      window.clearTimeout(timeoutId);
    }
  }

  /**
   * Automatically triggers link preview right after the user pastes a URL
   * (including bare domains like "www.amazon.in/..." or mobile share text).
   */
  function handleLinkPaste(event: React.ClipboardEvent<HTMLInputElement>) {
    const pastedText = event.clipboardData.getData("text").trim();
    if (!pastedText) return;

    const input = event.currentTarget;
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? input.value.length;
    const nextValue = (
      input.value.slice(0, start) +
      pastedText +
      input.value.slice(end)
    ).trim();

    const candidateUrl =
      extractCandidateUrl(nextValue) ?? extractCandidateUrl(pastedText);

    if (candidateUrl) {
      // If the user pasted share text or a bare URL without https://, clean the input value too
      if (candidateUrl !== nextValue) {
        event.preventDefault();
        setValue("link", candidateUrl, {
          shouldDirty: true,
          shouldValidate: true,
        });
      } else {
        skipNextLinkChangeResetRef.current = true;
      }
      void fetchLinkDetails(candidateUrl);
    }
  }

  async function onSubmit(values: WishFormValues) {
    if (isUploadingPhoto) {
      toast.error("Please wait for your photo to finish uploading.");
      return;
    }

    setSubmitError(null);

    const result =
      isEdit && initialWish
        ? await updateWish(initialWish.id, values)
        : await createWish(values);

    if (result.error) {
      setSubmitError(result.error);
      toast.error(result.error);
      return;
    }

    // The active photo is now persisted in Postgres — clear session tracking
    sessionUploadedUrlsRef.current.clear();

    if (!isEdit) {
      const categoryName =
        categories.find((c) => c.id === values.category_id)?.name ??
        "Uncategorized";
      trackEvent("wish_added", {
        has_link: Boolean(values.link?.trim()),
        priority: values.priority,
        category: categoryName,
        used_autofill: usedAutofillRef.current,
        has_photo: Boolean(values.image_url?.trim()),
      });
    }

    toast.success(
      isEdit ? "Wish updated successfully!" : "Wish added to your list!"
    );
    router.push("/list");
    router.refresh();
  }

  const formDisabled = isSubmitting || isUploadingPhoto;

  return (
    <div className="mx-auto w-full max-w-2xl px-5 pb-10 pt-6 sm:px-6 md:px-7 md:pt-7">
      {/* Pure dark header — matches reference "Add a wish" (no gradient banner, no boxed card) */}
      <header className="mb-6">
        <Link
          href="/list"
          className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 transition hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to list</span>
        </Link>

        <h1 className="font-display text-[2.5rem] leading-none text-white sm:text-5xl">
          {isEdit ? "Edit wish" : "Add a wish"}
        </h1>
      </header>

      {/* Form body */}
      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="space-y-5"
      >
        {/* Load or submit error banner */}
        {(loadError || submitError) && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl bg-red-500/10 px-4 py-3 text-sm text-red-200 ring-1 ring-red-500/30"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <span>{submitError ?? loadError}</span>
          </div>
        )}

        {/* Inline Category Row (matches reference: "Category:" on left, compact dark pill on right) */}
        <div className="flex items-center justify-between gap-4">
          <label
            htmlFor="wish-category"
            className="text-sm font-medium text-zinc-300"
          >
            Category:
          </label>
          <div className="relative min-w-[180px] max-w-[260px] flex-1 sm:flex-none">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-300"
            >
              {selectedCategory ? (
                <CategoryIcon
                  icon={selectedCategory.emoji}
                  className="h-3.5 w-3.5"
                />
              ) : (
                <Tag className="h-3.5 w-3.5 text-zinc-400" />
              )}
            </span>
            <select
              id="wish-category"
              disabled={isSubmitting}
              {...register("category_id")}
              className="w-full appearance-none rounded-full bg-card py-2 pl-9 pr-9 text-xs font-medium text-white transition hover:bg-card-hover focus:outline-none focus:ring-2 focus:ring-accent disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
            >
              <option value="" className="bg-card text-zinc-300">
                General
              </option>
              {categories.map((category) => (
                <option
                  key={category.id}
                  value={category.id}
                  className="bg-card text-white"
                >
                  {category.name}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          </div>
        </div>

        {/* 1. Product Link (optional URL — paste here to auto-fill empty fields) */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="wish-link"
              className="block text-xs font-medium text-zinc-400"
            >
              Product link{" "}
              <span className="text-zinc-500">(paste to auto-fill)</span>
            </label>

            <div className="flex items-center gap-2">
              {safePreviewUrl && (
                <button
                  type="button"
                  disabled={isSubmitting || previewStatus === "loading"}
                  onClick={() => {
                    if (linkValue.trim() !== safePreviewUrl) {
                      setValue("link", safePreviewUrl, {
                        shouldDirty: true,
                        shouldValidate: true,
                      });
                    }
                    void fetchLinkDetails(safePreviewUrl);
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-card px-2.5 py-1 text-xs font-medium text-zinc-200 transition hover:bg-card-hover hover:text-accent disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Wand2 className="h-3 w-3" />
                  <span>Auto-fill</span>
                </button>
              )}

              {hasLinkText &&
                (safePreviewUrl ? (
                  <a
                    href={safePreviewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-2.5 py-1 text-xs font-semibold text-accent transition hover:bg-accent/25"
                  >
                    <span>Open</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  <span
                    title="Start your link with http:// or https:// to preview"
                    className="inline-flex cursor-not-allowed items-center gap-1 rounded-full bg-card px-2.5 py-1 text-xs font-medium text-zinc-500"
                  >
                    <span>Open</span>
                    <ExternalLink className="h-3 w-3" />
                  </span>
                ))}
            </div>
          </div>

          <div className="relative">
            <Link2 className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              id="wish-link"
              type="url"
              inputMode="url"
              disabled={isSubmitting}
              placeholder="https://..."
              aria-invalid={Boolean(errors.link)}
              {...register("link", {
                onChange: () => {
                  if (skipNextLinkChangeResetRef.current) {
                    skipNextLinkChangeResetRef.current = false;
                    return;
                  }
                  if (previewStatus === "error" || previewStatus === "success") {
                    setPreviewStatus("idle");
                    setPreviewMessage(null);
                  }
                },
              })}
              onPaste={handleLinkPaste}
              className={`w-full rounded-2xl bg-card py-3.5 pl-11 pr-4 text-sm text-white placeholder:text-zinc-500 transition focus:bg-[#222227] focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60 ${errors.link
                ? "ring-2 ring-red-500/70 focus:ring-red-400"
                : "focus:ring-accent/80"
                }`}
            />
          </div>

          {/* Live link auto-fill status feedback */}
          {previewStatus === "loading" && (
            <p
              role="status"
              aria-live="polite"
              className="flex items-center gap-1.5 text-xs font-medium text-accent"
            >
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Fetching details...</span>
            </p>
          )}

          {previewStatus === "success" && previewMessage && (
            <p
              role="status"
              aria-live="polite"
              className="flex items-center gap-1.5 text-xs font-medium text-emerald-400"
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>{previewMessage}</span>
            </p>
          )}

          {previewStatus === "error" && previewMessage && (
            <p
              role="status"
              aria-live="polite"
              className="flex items-center gap-1.5 text-xs font-medium text-amber-300"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{previewMessage}</span>
            </p>
          )}

          {errors.link && (
            <p role="alert" className="text-xs font-medium text-red-400">
              {errors.link.message}
            </p>
          )}
        </div>

        {/* 2. Wish Name (required) */}
        <div className="space-y-1.5">
          <label
            htmlFor="wish-name"
            className="block text-xs font-medium text-zinc-400"
          >
            Name <span className="text-red-400">*</span>
          </label>
          <input
            id="wish-name"
            type="text"
            autoComplete="off"
            disabled={isSubmitting}
            placeholder="e.g. Sony WH-1000XM5 Headphones"
            aria-invalid={Boolean(errors.name)}
            {...register("name")}
            className={`w-full rounded-2xl bg-card px-4 py-3.5 text-sm text-white placeholder:text-zinc-500 transition focus:bg-[#222227] focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60 ${errors.name
              ? "ring-2 ring-red-500/70 focus:ring-red-400"
              : "focus:ring-accent/80"
              }`}
          />
          {errors.name && (
            <p role="alert" className="text-xs font-medium text-red-400">
              {errors.name.message}
            </p>
          )}
        </div>

        {/* 3. Description (optional) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="wish-description"
              className="block text-xs font-medium text-zinc-400"
            >
              Description
            </label>
            <span className="text-[11px] tabular-nums text-zinc-500">
              {descriptionValue.length}/500
            </span>
          </div>
          <textarea
            id="wish-description"
            rows={3}
            disabled={isSubmitting}
            placeholder="Color, size, edition, or a note for friends..."
            aria-invalid={Boolean(errors.description)}
            {...register("description")}
            className={`w-full resize-none rounded-2xl bg-card px-4 py-3.5 text-sm text-white placeholder:text-zinc-500 transition focus:bg-[#222227] focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60 ${errors.description
              ? "ring-2 ring-red-500/70 focus:ring-red-400"
              : "focus:ring-accent/80"
              }`}
          />
          {errors.description && (
            <p role="alert" className="text-xs font-medium text-red-400">
              {errors.description.message}
            </p>
          )}
        </div>

        {/* 4. Price + Currency Row */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-[1fr_10rem]">
          <div className="space-y-1.5">
            <label
              htmlFor="wish-price"
              className="block text-xs font-medium text-zinc-400"
            >
              Price
            </label>
            <div className="relative">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm font-medium text-zinc-400"
              >
                {currencySymbol}
              </span>
              <input
                id="wish-price"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                disabled={isSubmitting}
                placeholder="0"
                aria-invalid={Boolean(errors.price)}
                {...register("price")}
                className={`w-full rounded-2xl bg-card py-3.5 pl-10 pr-4 text-sm tabular-nums text-white placeholder:text-zinc-500 transition focus:bg-[#222227] focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60 ${errors.price
                  ? "ring-2 ring-red-500/70 focus:ring-red-400"
                  : "focus:ring-accent/80"
                  }`}
              />
            </div>
            {errors.price && (
              <p role="alert" className="text-xs font-medium text-red-400">
                {errors.price.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="wish-currency"
              className="block text-xs font-medium text-zinc-400"
            >
              Currency
            </label>
            <div className="relative">
              <select
                id="wish-currency"
                disabled={isSubmitting}
                aria-invalid={Boolean(errors.currency)}
                {...register("currency")}
                className="w-full appearance-none rounded-2xl bg-card py-3.5 pl-4 pr-9 text-sm font-medium text-white transition hover:bg-card-hover focus:outline-none focus:ring-2 focus:ring-accent/80 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {currencyOptions.map((item) => (
                  <option
                    key={item.code}
                    value={item.code}
                    className="bg-card text-white"
                  >
                    {item.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            </div>
            {errors.currency && (
              <p role="alert" className="text-xs font-medium text-red-400">
                {errors.currency.message}
              </p>
            )}
          </div>
        </div>

        {/* 5. Photo Upload (clean solid dark box matching reference) */}
        <Controller
          name="image_url"
          control={control}
          render={({ field }) => (
            <PhotoUploadField
              value={field.value ?? ""}
              onChange={field.onChange}
              onUploadedNewFile={handleUploadedNewFile}
              onRemoveCurrent={(currentUrl) => {
                void cleanupUnsavedSessionUpload(currentUrl);
              }}
              onUploadingChange={setIsUploadingPhoto}
              suggestedLinkImage={suggestedLinkImage}
              onUseSuggestedImage={handleUseSuggestedImage}
              onDismissSuggestedImage={() => setSuggestedLinkImage(null)}
              wishName={nameValue}
              disabled={isSubmitting}
              error={errors.image_url?.message}
            />
          )}
        />

        {/* 6. Priority Picker */}
        <div className="space-y-2 pt-1">
          <span className="block text-xs font-medium text-zinc-400">
            Priority
          </span>
          <Controller
            name="priority"
            control={control}
            render={({ field }) => (
              <PriorityPicker
                value={field.value}
                onChange={field.onChange}
                disabled={isSubmitting}
                error={errors.priority?.message}
              />
            )}
          />
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col-reverse gap-3 pt-4 sm:flex-row sm:items-center sm:justify-end">
          <Link
            href="/list"
            onClick={() => {
              sessionUploadedUrlsRef.current.forEach((url) => {
                void cleanupUnsavedSessionUpload(url);
              });
            }}
            className="inline-flex items-center justify-center rounded-full bg-card px-6 py-3 text-sm font-medium text-zinc-300 transition hover:bg-card-hover hover:text-white active:scale-[0.98]"
          >
            Cancel
          </Link>

          <button
            type="submit"
            disabled={formDisabled}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-accent px-7 py-3 text-sm font-semibold text-accent-foreground transition hover:bg-accent-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{isEdit ? "Saving changes..." : "Adding wish..."}</span>
              </>
            ) : isUploadingPhoto ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Uploading photo...</span>
              </>
            ) : (
              <span>{isEdit ? "Save changes" : "Save wish"}</span>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
