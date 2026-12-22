"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Check,
  Copy,
  ExternalLink,
  Gift,
  Loader2,
  Mail,
  MessageCircle,
  RefreshCw,
  Share2,
  Trash2,
} from "lucide-react";
import {
  disableShareLink,
  regenerateShareLink,
  saveShareSettings,
} from "@/app/(app)/share/actions";
import { trackEvent } from "@/lib/analytics";
import type { Category, Share } from "@/types/database";

export interface CategoryWithCount extends Category {
  productCount: number;
}

export interface SharePreviewWish {
  id: string;
  name: string;
  image_url: string | null;
  category_id: string | null;
}

interface ShareClientProps {
  initialShare: Share | null;
  categories: CategoryWithCount[];
  previewWishes: SharePreviewWish[];
  totalWishCount: number;
  uncategorizedCount: number;
  ownerName: string;
  loadError: string | null;
}

function formatProductCount(count: number): string {
  return `${count} ${count === 1 ? "product" : "products"}`;
}

export default function ShareClient({
  initialShare,
  categories,
  previewWishes,
  totalWishCount,
  uncategorizedCount,
  ownerName,
  loadError,
}: ShareClientProps) {
  const [share, setShare] = useState<Share | null>(initialShare);

  // Empty array ([]) means "All categories" are shared (matches supabase/schema.sql)
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>(
    initialShare?.category_ids ?? []
  );
  const [hidePrices, setHidePrices] = useState<boolean>(
    initialShare?.hide_prices ?? false
  );
  const [allowComments, setAllowComments] = useState<boolean>(
    initialShare?.allow_comments ?? true
  );

  const [origin, setOrigin] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [isDisabling, setIsDisabling] = useState(false);
  const [confirmDisable, setConfirmDisable] = useState(false);

  // Read browser origin on mount so the displayed URL matches localhost or Vercel automatically
  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const isAllCategories = selectedCategoryIds.length === 0;

  // Calculate wishes matching the current category selection for the visual preview strip
  const includedWishes = useMemo(() => {
    if (isAllCategories) return previewWishes;
    const selectedSet = new Set(selectedCategoryIds);
    return previewWishes.filter(
      (wish) => wish.category_id && selectedSet.has(wish.category_id)
    );
  }, [isAllCategories, previewWishes, selectedCategoryIds]);

  const includedWishCount = useMemo(() => {
    if (isAllCategories) return totalWishCount;
    const selectedSet = new Set(selectedCategoryIds);
    return categories.reduce(
      (sum, cat) => (selectedSet.has(cat.id) ? sum + cat.productCount : sum),
      0
    );
  }, [categories, isAllCategories, selectedCategoryIds, totalWishCount]);

  // Detect unsaved changes when a share link already exists
  const hasUnsavedChanges = useMemo(() => {
    if (!share) return false;
    if (share.hide_prices !== hidePrices) return true;
    if (share.allow_comments !== allowComments) return true;

    const currentSorted = [...selectedCategoryIds].sort().join(",");
    const savedSorted = [...(share.category_ids ?? [])].sort().join(",");
    return currentSorted !== savedSorted;
  }, [share, hidePrices, allowComments, selectedCategoryIds]);

  const shareUrl = share
    ? origin
      ? `${origin}/w/${share.slug}`
      : `/w/${share.slug}`
    : "";

  function handleSelectAllCategories() {
    setSelectedCategoryIds([]);
  }

  function handleToggleCategory(categoryId: string) {
    setSelectedCategoryIds((prev) => {
      // Switching from "All categories" -> start custom selection with just this chip
      if (prev.length === 0) {
        return [categoryId];
      }

      const exists = prev.includes(categoryId);
      const next = exists
        ? prev.filter((id) => id !== categoryId)
        : [...prev, categoryId];

      // If every category is selected (and there are no uncategorized wishes) or none left,
      // fall back cleanly to "All categories"
      if (next.length === 0) {
        return [];
      }
      if (next.length === categories.length && uncategorizedCount === 0) {
        return [];
      }
      return next;
    });
  }

  async function handleSaveOrGenerate() {
    setIsSaving(true);
    setConfirmDisable(false);

    const result = await saveShareSettings({
      categoryIds: selectedCategoryIds,
      hidePrices,
      allowComments,
    });

    setIsSaving(false);

    if (result.error || !result.share) {
      toast.error(result.error || "Could not save share link.");
      return;
    }

    const wasNew = !share;
    setShare(result.share);
    setSelectedCategoryIds(result.share.category_ids ?? []);
    setHidePrices(result.share.hide_prices);
    setAllowComments(result.share.allow_comments);

    if (wasNew) {
      trackEvent("share_link_created");
    }

    toast.success(
      wasNew ? "Share link generated!" : "Share settings updated!"
    );
  }

  async function handleCopyLink() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      trackEvent("share_link_copied");
      toast.success("Link copied to clipboard!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy automatically. Please copy the link manually.");
    }
  }

  async function handleRegenerate() {
    setIsRegenerating(true);
    setConfirmDisable(false);

    const result = await regenerateShareLink();
    setIsRegenerating(false);

    if (result.error || !result.share) {
      toast.error(result.error || "Could not regenerate link.");
      return;
    }

    setShare(result.share);
    toast.success("Generated a new link! The old link is now invalid.");
  }

  async function handleDisable() {
    if (!confirmDisable) {
      setConfirmDisable(true);
      return;
    }

    setIsDisabling(true);
    const result = await disableShareLink();
    setIsDisabling(false);

    if (result.error) {
      toast.error(result.error);
      return;
    }

    setShare(null);
    setConfirmDisable(false);
    toast.success("Share link disabled. Anyone with the old link can no longer view it.");
  }

  // Pre-filled share URLs for WhatsApp and native Email (mailto:)
  const whatsappUrl = useMemo(() => {
    if (!shareUrl) return "#";
    const text = `Check out my wishlist on Pinlist:\n${shareUrl}`;
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  }, [shareUrl]);

  const mailtoUrl = useMemo(() => {
    if (!shareUrl) return "#";
    const subject = `${ownerName}'s Wishlist on Pinlist`;
    const body = `Hi!\n\nHere's my wishlist on Pinlist:\n${shareUrl}\n\nNo account needed to browse.`;
    return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }, [ownerName, shareUrl]);

  const isAnyActionBusy = isSaving || isRegenerating || isDisabling;

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 px-5 pb-10 pt-6 sm:px-6 md:px-7 md:pt-7">
      {/* Page Header — clean sentence-case Anton on pure dark canvas */}
      <header className="flex items-end justify-between gap-3">
        <h1 className="font-display text-[2.5rem] leading-none text-white sm:text-5xl">
          Share wishlist
        </h1>

        {share && (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Active
          </span>
        )}
      </header>

      {/* Server Load Error Banner */}
      {loadError && (
        <div
          role="alert"
          className="rounded-2xl bg-red-500/10 px-4 py-3 text-sm text-red-200 ring-1 ring-red-500/30"
        >
          {loadError}
        </div>
      )}

      {/* Horizontal Category Selection Pills (matches reference) */}
      <section aria-label="Choose categories to share">
        <div className="no-scrollbar -mx-5 flex items-center gap-2 overflow-x-auto px-5 pb-1 sm:-mx-6 sm:px-6 md:mx-0 md:px-0">
          <button
            type="button"
            onClick={handleSelectAllCategories}
            aria-pressed={isAllCategories}
            className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition-all duration-150 active:scale-95 sm:text-sm ${
              isAllCategories
                ? "bg-accent text-accent-foreground shadow-sm"
                : "bg-card text-zinc-300 hover:bg-card-hover hover:text-white"
            }`}
          >
            All categories
          </button>

          {categories.map((category) => {
            const isSelected =
              !isAllCategories && selectedCategoryIds.includes(category.id);

            return (
              <button
                key={category.id}
                type="button"
                onClick={() => handleToggleCategory(category.id)}
                aria-pressed={isSelected}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs transition-all duration-150 active:scale-95 sm:text-sm ${
                  isSelected
                    ? "bg-accent font-semibold text-accent-foreground shadow-sm"
                    : "bg-card font-normal text-zinc-200 hover:bg-card-hover hover:text-white"
                }`}
              >
                <span>{category.name}</span>
                <span aria-hidden="true" className="text-[13px] leading-none">
                  {category.emoji}
                </span>
              </button>
            );
          })}
        </div>

        {uncategorizedCount > 0 && !isAllCategories && (
          <p className="mt-2 text-xs text-zinc-500">
            {uncategorizedCount} uncategorized{" "}
            {uncategorizedCount === 1 ? "wish is" : "wishes are"} only included
            when &quot;All categories&quot; is selected.
          </p>
        )}
      </section>

      {/* Visual Product Preview Strip (matches reference's "7 products" thumbnail card) */}
      <section
        aria-label="Preview of shared wishes"
        className="overflow-hidden rounded-3xl p-4 sm:p-5"
        style={{
          background:
            "linear-gradient(155deg, rgba(200, 62, 27, 0.28) 0%, #1C1C1F 62%, #18181B 100%)",
        }}
      >
        <div className="mb-3.5 flex items-center justify-between gap-2">
          <span className="inline-flex items-center rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm">
            {formatProductCount(includedWishCount)}
          </span>

          {share && (
            <Link
              href={`/w/${share.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-white/80 transition hover:text-white"
            >
              <span>Preview page</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>

        {includedWishes.length > 0 ? (
          <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
            {includedWishes.slice(0, 12).map((wish) => (
              <div key={wish.id} className="w-24 shrink-0">
                <div className="h-24 w-24 overflow-hidden rounded-2xl bg-zinc-900">
                  {wish.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={wish.image_url}
                      alt={wish.name}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-zinc-900">
                      <Gift className="h-6 w-6 text-zinc-600" />
                    </div>
                  )}
                </div>
                <p className="mt-1.5 truncate text-center text-xs text-zinc-200">
                  {wish.name}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p className="py-5 text-center text-xs text-zinc-300/80">
            No wishes in this selection yet — you can still create your link and
            add wishes anytime.
          </p>
        )}
      </section>

      {/* Send / Share Link Section */}
      <section className="space-y-3">
        <h2 className="font-sans text-sm font-semibold text-zinc-200">
          Send to friends
        </h2>

        {share ? (
          <div className="space-y-3">
            {/* Copyable URL Field */}
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 items-center rounded-2xl bg-card px-4 py-3">
                <span className="truncate font-mono text-xs text-zinc-200 sm:text-sm">
                  {shareUrl}
                </span>
              </div>

              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground transition hover:bg-accent-hover active:scale-[0.98]"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    <span>Copy link</span>
                  </>
                )}
              </button>
            </div>

            {/* Quick Share Buttons: WhatsApp & Email */}
            <div className="grid grid-cols-2 gap-2.5">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackEvent("share_whatsapp_clicked")}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-card px-4 py-3 text-xs font-medium text-zinc-200 transition hover:bg-card-hover hover:text-white active:scale-[0.98] sm:text-sm"
              >
                <MessageCircle className="h-4 w-4 text-emerald-400" />
                <span>WhatsApp</span>
              </a>

              <a
                href={mailtoUrl}
                onClick={() => trackEvent("share_email_clicked")}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-card px-4 py-3 text-xs font-medium text-zinc-200 transition hover:bg-card-hover hover:text-white active:scale-[0.98] sm:text-sm"
              >
                <Mail className="h-4 w-4 text-zinc-300" />
                <span>Email</span>
              </a>
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={isAnyActionBusy}
            onClick={handleSaveOrGenerate}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-accent px-6 py-3.5 text-sm font-semibold text-accent-foreground transition hover:bg-accent-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSaving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Generating link...</span>
              </>
            ) : (
              <>
                <Share2 className="h-4 w-4" />
                <span>Generate share link</span>
              </>
            )}
          </button>
        )}
      </section>

      {/* Access Settings — clean flat rows matching reference (no bordered sub-cards or icon boxes) */}
      <section className="space-y-1 pt-1">
        <h2 className="mb-2 font-sans text-sm font-semibold text-zinc-200">
          Access settings
        </h2>

        <label className="flex cursor-pointer items-center justify-between gap-4 border-b border-white/[0.06] py-3.5">
          <div>
            <p className="text-sm font-medium text-white">Allow commenting</p>
            <p className="mt-0.5 text-xs text-zinc-400">
              Friends can leave short notes on wishes.
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={allowComments}
            aria-label="Allow commenting"
            onClick={() => setAllowComments((prev) => !prev)}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
              allowComments ? "bg-accent" : "bg-zinc-700"
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                allowComments ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </label>

        <label className="flex cursor-pointer items-center justify-between gap-4 py-3.5">
          <div>
            <p className="text-sm font-medium text-white">Hide prices</p>
            <p className="mt-0.5 text-xs text-zinc-400">
              Keep item prices private on the shared page.
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={hidePrices}
            aria-label="Hide prices"
            onClick={() => setHidePrices((prev) => !prev)}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
              hidePrices ? "bg-accent" : "bg-zinc-700"
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                hidePrices ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </label>

        {/* Save button appears cleanly whenever an existing share has unsaved edits */}
        {share && hasUnsavedChanges && (
          <div className="pt-3">
            <button
              type="button"
              disabled={isAnyActionBusy}
              onClick={handleSaveOrGenerate}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground transition hover:bg-accent-hover active:scale-[0.98] disabled:opacity-50"
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Saving changes...</span>
                </>
              ) : (
                <>
                  <Check className="h-4 w-4" />
                  <span>Save share settings</span>
                </>
              )}
            </button>
          </div>
        )}
      </section>

      {/* Link Controls: Regenerate or Disable */}
      {share && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-4">
          <button
            type="button"
            disabled={isAnyActionBusy}
            onClick={handleRegenerate}
            className="inline-flex items-center gap-1.5 rounded-full bg-card px-4 py-2 text-xs font-medium text-zinc-300 transition hover:bg-card-hover hover:text-white disabled:opacity-50"
          >
            {isRegenerating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            <span>Regenerate link</span>
          </button>

          <div className="flex items-center gap-2">
            {confirmDisable && (
              <button
                type="button"
                disabled={isAnyActionBusy}
                onClick={() => setConfirmDisable(false)}
                className="rounded-full px-3 py-2 text-xs font-medium text-zinc-400 transition hover:text-white"
              >
                Cancel
              </button>
            )}

            <button
              type="button"
              disabled={isAnyActionBusy}
              onClick={handleDisable}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium transition disabled:opacity-50 ${
                confirmDisable
                  ? "bg-red-500 text-white hover:bg-red-600"
                  : "bg-red-500/10 text-red-300 hover:bg-red-500/20"
              }`}
            >
              {isDisabling ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Trash2 className="h-3.5 w-3.5" />
              )}
              <span>
                {confirmDisable ? "Confirm disable" : "Disable link"}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
