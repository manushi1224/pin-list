"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Check,
  Copy,
  ExternalLink,
  EyeOff,
  Link2,
  Loader2,
  Mail,
  MessageCircle,
  MessageSquare,
  RefreshCw,
  Share2,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  disableShareLink,
  regenerateShareLink,
  saveShareSettings,
} from "@/app/(app)/share/actions";
import type { Category, Share } from "@/types/database";

export interface CategoryWithCount extends Category {
  productCount: number;
}

interface ShareClientProps {
  initialShare: Share | null;
  categories: CategoryWithCount[];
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

  // Calculate how many wishes will be visible under the current category selection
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

    toast.success(
      wasNew ? "Share link generated!" : "Share settings updated!"
    );
  }

  async function handleCopyLink() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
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
    const text = `Hey! Check out my wishlist on WishNest ✨\n${shareUrl}`;
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  }, [shareUrl]);

  const mailtoUrl = useMemo(() => {
    if (!shareUrl) return "#";
    const subject = `${ownerName}'s Wishlist on WishNest`;
    const body = `Hi!\n\nHere's my wishlist on WishNest:\n${shareUrl}\n\nNo account needed to browse!`;
    return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }, [ownerName, shareUrl]);

  const isAnyActionBusy = isSaving || isRegenerating || isDisabling;

  return (
    <div className="space-y-6 px-4 py-6 md:px-0 md:py-0">
      {/* Page Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl tracking-wide text-white sm:text-4xl">
            SHARE WISHLIST
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Create a public link so friends and family can browse your wishes—no
            login required.
          </p>
        </div>

        {share && (
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Link active
          </span>
        )}
      </div>

      {/* Server Load Error Banner */}
      {loadError && (
        <div
          role="alert"
          className="rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200"
        >
          {loadError}
        </div>
      )}

      {/* Active Share Link Card (shown when a link exists) */}
      {share && (
        <section className="rounded-2xl border border-accent/35 bg-card p-5 shadow-lg shadow-black/20 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
                <Link2 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-xl tracking-wide text-white">
                  YOUR PUBLIC LINK
                </h2>
                <p className="text-xs text-zinc-400">
                  Sharing {formatProductCount(includedWishCount)}
                  {share.hide_prices ? " · Prices hidden" : " · Prices visible"}
                  {share.allow_comments ? " · Comments on" : " · Comments off"}
                </p>
              </div>
            </div>

            <Link
              href={`/w/${share.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:border-accent/60 hover:text-accent active:scale-95"
            >
              <span>Preview</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>

          {/* Copyable URL Field */}
          <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center rounded-xl border border-border bg-background px-3.5 py-2.5">
              <span className="truncate font-mono text-xs text-zinc-200 sm:text-sm">
                {shareUrl}
              </span>
            </div>

            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground transition hover:bg-accent-hover active:scale-[0.98]"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  <span>Copy link</span>
                </>
              )}
            </button>
          </div>

          {/* Quick Share Buttons: WhatsApp & Email (mailto) */}
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-4 py-2.5 text-sm font-semibold text-emerald-300 transition hover:bg-emerald-500/25 active:scale-[0.98]"
            >
              <MessageCircle className="h-4 w-4" />
              <span>Share on WhatsApp</span>
            </a>

            <a
              href={mailtoUrl}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-semibold text-zinc-200 transition hover:border-zinc-600 hover:bg-card-hover hover:text-white active:scale-[0.98]"
            >
              <Mail className="h-4 w-4" />
              <span>Share via Email</span>
            </a>
          </div>

          {/* Link Controls: Regenerate or Disable */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <button
              type="button"
              disabled={isAnyActionBusy}
              onClick={handleRegenerate}
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-semibold text-zinc-300 transition hover:border-zinc-600 hover:text-white disabled:opacity-50"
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
                  className="rounded-xl px-3 py-2 text-xs font-medium text-zinc-400 transition hover:text-white"
                >
                  Cancel
                </button>
              )}

              <button
                type="button"
                disabled={isAnyActionBusy}
                onClick={handleDisable}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                  confirmDisable
                    ? "border-red-500 bg-red-500 text-white hover:bg-red-600"
                    : "border-red-500/35 bg-red-500/10 text-red-300 hover:bg-red-500/20"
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
        </section>
      )}

      {/* Configuration Card: Categories + Privacy Toggles + Generate/Save Button */}
      <section className="space-y-6 rounded-2xl border border-border bg-card p-5 sm:p-6">
        {/* 1. Category Selection Chips */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl tracking-wide text-white">
                CHOOSE CATEGORIES
              </h2>
              <p className="mt-0.5 text-xs text-zinc-400">
                Pick specific categories or share everything in your wishlist.
              </p>
            </div>
            <span className="rounded-full bg-background px-3 py-1 text-xs font-semibold text-accent">
              {formatProductCount(includedWishCount)} selected
            </span>
          </div>

          {totalWishCount === 0 && (
            <div className="mt-3 flex items-center gap-2 rounded-xl border border-border bg-background/70 px-3.5 py-2.5 text-xs text-zinc-400">
              <Sparkles className="h-4 w-4 shrink-0 text-accent" />
              <span>
                You don&apos;t have any wishes yet—you can still create your
                link now and add wishes anytime.
              </span>
            </div>
          )}

          <div className="mt-4 flex flex-wrap gap-2.5">
            {/* "All categories" chip */}
            <button
              type="button"
              onClick={handleSelectAllCategories}
              aria-pressed={isAllCategories}
              className={`inline-flex items-center gap-2 rounded-2xl border px-3.5 py-2.5 text-left text-xs font-semibold transition-all duration-150 active:scale-[0.98] sm:text-sm ${
                isAllCategories
                  ? "border-accent bg-accent text-accent-foreground shadow-sm"
                  : "border-border bg-background text-zinc-200 hover:border-zinc-600 hover:bg-card-hover"
              }`}
            >
              <span>✨ All categories</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  isAllCategories
                    ? "bg-black/15 text-accent-foreground"
                    : "bg-zinc-800 text-zinc-400"
                }`}
              >
                {formatProductCount(totalWishCount)}
              </span>
            </button>

            {/* Individual category chips with product counts */}
            {categories.map((category) => {
              const isSelected =
                !isAllCategories && selectedCategoryIds.includes(category.id);

              return (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => handleToggleCategory(category.id)}
                  aria-pressed={isSelected}
                  style={
                    isSelected
                      ? {
                          backgroundColor: `${category.color}26`,
                          borderColor: category.color,
                        }
                      : {
                          borderColor: `${category.color}38`,
                        }
                  }
                  className={`inline-flex items-center gap-2 rounded-2xl border px-3.5 py-2.5 text-left text-xs font-medium transition-all duration-150 active:scale-[0.98] sm:text-sm ${
                    isSelected
                      ? "text-white shadow-sm"
                      : "bg-background text-zinc-300 hover:bg-card-hover hover:text-white"
                  }`}
                >
                  <span aria-hidden="true">{category.emoji}</span>
                  <span className="font-semibold">{category.name}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] ${
                      isSelected
                        ? "bg-black/30 text-white"
                        : "bg-zinc-800/90 text-zinc-400"
                    }`}
                  >
                    {formatProductCount(category.productCount)}
                  </span>
                </button>
              );
            })}
          </div>

          {uncategorizedCount > 0 && !isAllCategories && (
            <p className="mt-2.5 text-xs text-zinc-500">
              Note: {uncategorizedCount} uncategorized{" "}
              {uncategorizedCount === 1 ? "wish is" : "wishes are"} only
              included when &quot;All categories&quot; is selected.
            </p>
          )}
        </div>

        {/* 2. Privacy & Interaction Toggles */}
        <div className="space-y-3 border-t border-border pt-5">
          <h2 className="font-display text-xl tracking-wide text-white">
            LINK OPTIONS
          </h2>

          {/* Hide Prices Toggle */}
          <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-border bg-background/70 p-4 transition hover:border-zinc-700">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-zinc-800 text-zinc-300">
                <EyeOff className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">Hide prices</p>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Keep item prices private on your shared wishlist page.
                </p>
              </div>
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

          {/* Allow Commenting Toggle */}
          <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-border bg-background/70 p-4 transition hover:border-zinc-700">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-zinc-800 text-zinc-300">
                <MessageSquare className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">
                  Allow commenting
                </p>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Let friends leave a short note on any wish. You&apos;ll see
                  their comments right inside your wishlist.
                </p>
              </div>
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
        </div>

        {/* 3. Generate Link / Save Changes Primary Button */}
        <div className="flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-zinc-400">
            {share
              ? hasUnsavedChanges
                ? "You have unsaved changes to your share settings."
                : "Your share settings are up to date."
              : "Generates a short private-by-obscurity URL you can disable anytime."}
          </p>

          <button
            type="button"
            disabled={isAnyActionBusy || (Boolean(share) && !hasUnsavedChanges)}
            onClick={handleSaveOrGenerate}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground transition hover:bg-accent-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSaving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{share ? "Saving..." : "Generating..."}</span>
              </>
            ) : share ? (
              <>
                <Check className="h-4 w-4" />
                <span>Save changes</span>
              </>
            ) : (
              <>
                <Share2 className="h-4 w-4" />
                <span>Generate link</span>
              </>
            )}
          </button>
        </div>
      </section>
    </div>
  );
}
