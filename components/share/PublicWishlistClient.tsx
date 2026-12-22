"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  CheckCircle2,
  ExternalLink,
  Gift,
  Loader2,
  MessageSquare,
  Send,
  X,
} from "lucide-react";
import CategoryIcon from "@/components/ui/CategoryIcon";
import PriorityIcon from "@/components/ui/PriorityIcon";
import { trackEvent } from "@/lib/analytics";
import {
  PRIORITY_CONFIG,
  formatPrice,
  getPillTextColor,
  getSafeExternalUrl,
  type WishWithCategory,
} from "@/lib/wishes";
import {
  COMMENT_BODY_MAX_LENGTH,
  COMMENT_NAME_MAX_LENGTH,
  formatCommentTime,
} from "@/lib/validations/share";
import type { PublicOwnerProfile } from "@/lib/public-share";
import type { Category, Comment } from "@/types/database";

interface PublicWishlistClientProps {
  slug: string;
  owner: PublicOwnerProfile;
  categories: Category[];
  wishes: WishWithCategory[];
  hidePrices: boolean;
  allowComments: boolean;
  initialCommentsByWishId: Record<string, Comment[]>;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "W";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function PublicWishlistClient({
  slug,
  owner,
  categories,
  wishes,
  hidePrices,
  allowComments,
  initialCommentsByWishId,
}: PublicWishlistClientProps) {
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("all");
  const [commentsByWishId, setCommentsByWishId] = useState<
    Record<string, Comment[]>
  >(initialCommentsByWishId);
  const [activeCommentWish, setActiveCommentWish] =
    useState<WishWithCategory | null>(null);

  // Comment form state
  const [authorName, setAuthorName] = useState("");
  const [commentBody, setCommentBody] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [avatarFailed, setAvatarFailed] = useState(false);
  const hasTrackedViewRef = useRef(false);

  // Track anonymous share page view (never sends slug or owner name)
  useEffect(() => {
    if (hasTrackedViewRef.current) return;
    hasTrackedViewRef.current = true;
    trackEvent("share_page_viewed");
  }, []);

  // Allow keyboard users to close the comments modal with the Escape key
  useEffect(() => {
    if (!activeCommentWish) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setActiveCommentWish(null);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [activeCommentWish]);

  // Only show category filter chips if there are at least 2 categories represented
  const visibleCategories = useMemo(() => {
    const usedIds = new Set(
      wishes.map((w) => w.category_id).filter(Boolean) as string[]
    );
    return categories.filter((c) => usedIds.has(c.id));
  }, [categories, wishes]);

  const filteredWishes = useMemo(() => {
    if (selectedCategoryId === "all") return wishes;
    return wishes.filter((w) => w.category_id === selectedCategoryId);
  }, [wishes, selectedCategoryId]);

  const activeWishComments = activeCommentWish
    ? commentsByWishId[activeCommentWish.id] ?? []
    : [];

  async function handleSubmitComment(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCommentWish) return;

    const trimmedName = authorName.trim();
    const trimmedBody = commentBody.trim();

    if (!trimmedName) {
      setFormError("Please enter your name.");
      return;
    }
    if (!trimmedBody) {
      setFormError("Please write a short message.");
      return;
    }

    setFormError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/public/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          wishId: activeCommentWish.id,
          authorName: trimmedName,
          body: trimmedBody,
          website: honeypot,
        }),
      });

      const payload = (await response.json()) as {
        ok?: boolean;
        comment?: Comment;
        error?: string;
      };

      if (!response.ok || !payload.ok || !payload.comment) {
        const message =
          payload.error || "Could not post your comment. Please try again.";
        setFormError(message);
        toast.error(message);
        return;
      }

      const newComment = payload.comment;
      setCommentsByWishId((prev) => ({
        ...prev,
        [activeCommentWish.id]: [...(prev[activeCommentWish.id] ?? []), newComment],
      }));
      setCommentBody("");
      trackEvent("comment_posted");
      toast.success("Comment posted!");
    } catch {
      const message = "Network error. Please try again.";
      setFormError(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  const wishWord = wishes.length === 1 ? "wish" : "wishes";

  return (
    <div className="min-h-screen bg-background pb-16 text-white">
      {/* Seamless warm terracotta top fade behind owner header + category chips */}
      <div
        className="pb-5"
        style={{
          background:
            "linear-gradient(180deg, #C83E1B 0%, rgba(168, 52, 22, 0.55) 58%, rgba(14, 14, 16, 0) 100%)",
        }}
      >
        <div className="mx-auto max-w-6xl px-5 pt-7 sm:px-6 sm:pt-8">
          <header className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              {owner.avatar_url && !avatarFailed ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={owner.avatar_url}
                  alt={owner.name}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="h-14 w-14 shrink-0 rounded-full object-cover ring-2 ring-white/25 sm:h-16 sm:w-16"
                />
              ) : (
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-accent font-display text-xl text-accent-foreground ring-2 ring-white/25 sm:h-16 sm:w-16 sm:text-2xl">
                  {getInitials(owner.name)}
                </div>
              )}

              <div className="min-w-0">
                <h1 className="truncate font-display text-4xl leading-none text-white sm:text-5xl">
                  {owner.name}&apos;s wishlist
                </h1>
                <p className="mt-1.5 text-xs text-white/80 sm:text-sm">
                  {wishes.length} {wishWord}
                  {allowComments ? " · Comments open" : ""}
                </p>
              </div>
            </div>

            <Link
              href="/login"
              className="inline-flex w-fit items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-xs font-semibold text-accent-foreground shadow-sm transition hover:bg-accent-hover active:scale-[0.98] sm:text-sm"
            >
              <Gift className="h-4 w-4" />
              <span>Create your own</span>
            </Link>
          </header>

          {/* Frosted Category Filter Chips inside the warm fade */}
          {visibleCategories.length > 1 && (
            <nav
              aria-label="Filter shared wishes by category"
              className="no-scrollbar mt-5 flex items-center gap-2 overflow-x-auto pb-1"
            >
              <button
                type="button"
                onClick={() => setSelectedCategoryId("all")}
                aria-pressed={selectedCategoryId === "all"}
                className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition active:scale-95 sm:text-sm ${selectedCategoryId === "all"
                    ? "bg-accent text-accent-foreground shadow-sm"
                    : "bg-black/25 text-white/90 backdrop-blur-md hover:bg-black/40 hover:text-white"
                  }`}
              >
                All
              </button>

              {visibleCategories.map((category) => {
                const isActive = selectedCategoryId === category.id;
                return (
                  <button
                    key={category.id}
                    type="button"
                    onClick={() => setSelectedCategoryId(category.id)}
                    aria-pressed={isActive}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs transition active:scale-95 sm:text-sm ${isActive
                        ? "bg-accent font-semibold text-accent-foreground shadow-sm"
                        : "bg-black/25 font-normal text-white/90 backdrop-blur-md hover:bg-black/40 hover:text-white"
                      }`}
                  >
                    <CategoryIcon
                      icon={category.emoji}
                      className="h-3.5 w-3.5 shrink-0"
                    />
                    <span>{category.name}</span>
                  </button>
                );
              })}
            </nav>
          )}
        </div>
      </div>

      {/* Read-only Wishes Grid OR Empty State */}
      <main className="mx-auto max-w-6xl px-4 pt-2 sm:px-6">
        {filteredWishes.length > 0 ? (
          <section
            aria-label={`${owner.name}'s wishes`}
            className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4"
          >
            {filteredWishes.map((wish) => (
              <PublicWishCard
                key={wish.id}
                wish={wish}
                hidePrices={hidePrices}
                allowComments={allowComments}
                commentCount={(commentsByWishId[wish.id] ?? []).length}
                onOpenComments={() => {
                  setFormError(null);
                  setActiveCommentWish(wish);
                }}
              />
            ))}
          </section>
        ) : (
          <section className="flex flex-col items-center justify-center rounded-2xl bg-card px-6 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/[0.06] text-zinc-200">
              <Gift className="h-6 w-6" />
            </div>
            <h2 className="mt-4 font-display text-2xl text-white">
              No wishes yet
            </h2>
            <p className="mt-1.5 max-w-sm text-sm text-zinc-400">
              {owner.name} hasn&apos;t added any wishes to this shared list yet.
            </p>
          </section>
        )}
      </main>

      {/* Comments Modal (when allowComments is enabled) */}
      {allowComments && activeCommentWish && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="public-comments-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setActiveCommentWish(null);
            }
          }}
        >
          <div className="flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-card shadow-2xl ring-1 ring-white/10 sm:rounded-3xl">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3 border-b border-white/[0.06] px-5 py-4">
              <div className="min-w-0">
                <p className="text-xs font-medium text-zinc-400">Comments</p>
                <h2
                  id="public-comments-title"
                  className="truncate font-sans text-base font-semibold text-white"
                >
                  {activeCommentWish.name}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setActiveCommentWish(null)}
                aria-label="Close comments"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-zinc-400 transition hover:bg-white/[0.08] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Existing Comments List */}
            <div className="flex-1 space-y-2.5 overflow-y-auto px-5 py-4">
              {activeWishComments.length === 0 ? (
                <div className="rounded-2xl bg-background/60 px-4 py-8 text-center">
                  <MessageSquare className="mx-auto h-5 w-5 text-zinc-500" />
                  <p className="mt-2 text-sm font-medium text-zinc-300">
                    No comments yet
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-500">
                    Leave a note for {owner.name}.
                  </p>
                </div>
              ) : (
                activeWishComments.map((comment) => (
                  <div
                    key={comment.id}
                    className="rounded-2xl bg-background/80 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-accent">
                        {comment.author_name}
                      </span>
                      <span className="text-[11px] text-zinc-500">
                        {formatCommentTime(comment.created_at)}
                      </span>
                    </div>
                    <p className="mt-1.5 whitespace-pre-wrap break-words text-sm text-zinc-200">
                      {comment.body}
                    </p>
                  </div>
                ))
              )}
            </div>

            {/* Add Comment Form */}
            <form
              onSubmit={handleSubmitComment}
              className="space-y-3 border-t border-white/[0.06] bg-[#151518] px-5 py-4"
            >
              {formError && (
                <div
                  role="alert"
                  className="rounded-2xl bg-red-500/10 px-3 py-2 text-xs text-red-200 ring-1 ring-red-500/30"
                >
                  {formError}
                </div>
              )}

              {/* Hidden honeypot input for basic spam bot filtering */}
              <input
                type="text"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                className="hidden"
                aria-hidden="true"
              />

              <div>
                <label
                  htmlFor="comment-author-name"
                  className="mb-1 block text-xs font-medium text-zinc-400"
                >
                  Your name
                </label>
                <input
                  id="comment-author-name"
                  type="text"
                  required
                  maxLength={COMMENT_NAME_MAX_LENGTH}
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder="e.g. Rohan"
                  className="w-full rounded-2xl bg-background px-4 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-accent/80"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label
                    htmlFor="comment-body"
                    className="text-xs font-medium text-zinc-400"
                  >
                    Message
                  </label>
                  <span className="text-[11px] tabular-nums text-zinc-500">
                    {commentBody.length}/{COMMENT_BODY_MAX_LENGTH}
                  </span>
                </div>
                <textarea
                  id="comment-body"
                  rows={3}
                  required
                  maxLength={COMMENT_BODY_MAX_LENGTH}
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                  placeholder="Leave a friendly note or ask about size/color..."
                  className="w-full resize-none rounded-2xl bg-background px-4 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-accent/80"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-accent px-4 py-3 text-sm font-semibold text-accent-foreground transition hover:bg-accent-hover active:scale-[0.98] disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Posting...</span>
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    <span>Post comment</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

interface PublicWishCardProps {
  wish: WishWithCategory;
  hidePrices: boolean;
  allowComments: boolean;
  commentCount: number;
  onOpenComments: () => void;
}

function PublicWishCard({
  wish,
  hidePrices,
  allowComments,
  commentCount,
  onOpenComments,
}: PublicWishCardProps) {
  const [imageFailed, setImageFailed] = useState(false);

  const priority = PRIORITY_CONFIG[wish.priority];
  const formattedPrice = hidePrices
    ? null
    : formatPrice(wish.price, wish.currency);
  const safeLink = getSafeExternalUrl(wish.link);
  const isGot = wish.status === "got";
  const showImage = Boolean(wish.image_url && !imageFailed);

  return (
    <article className="group flex flex-row gap-3.5 rounded-2xl bg-card p-3 transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#232328] hover:shadow-xl hover:shadow-black/35 sm:flex-col sm:gap-0 sm:overflow-hidden sm:p-0">
      {/* Photo Thumbnail (square on mobile like reference, banner on desktop) */}
      <div className="relative h-[84px] w-[84px] shrink-0 overflow-hidden rounded-xl bg-zinc-900 sm:h-44 sm:w-full sm:rounded-b-none sm:rounded-t-2xl">
        {showImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={wish.image_url!}
            alt={wish.name}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${isGot ? "opacity-70 grayscale-[35%]" : ""
              }`}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-zinc-900">
            <Gift className="h-7 w-7 text-zinc-600 sm:h-9 sm:w-9" />
          </div>
        )}

        {isGot && (
          <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-emerald-400 px-2 py-0.5 text-[10px] font-semibold text-zinc-950 shadow-sm sm:text-xs">
            <CheckCircle2 className="h-3 w-3" />
            <span>Got it</span>
          </span>
        )}
      </div>

      {/* Card Body */}
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 sm:gap-3 sm:p-4">
        <div className="space-y-1">
          {/* Solid Category Pill + Optional Price */}
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              {wish.category ? (
                <span
                  style={{
                    backgroundColor: wish.category.color,
                    color: getPillTextColor(wish.category.color),
                  }}
                  className="inline-flex max-w-full items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-tight"
                >
                  <CategoryIcon
                    icon={wish.category.emoji}
                    className="h-3 w-3 shrink-0"
                  />
                  <span className="truncate">{wish.category.name}</span>
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full bg-zinc-800 px-2.5 py-0.5 text-[11px] font-medium leading-tight text-zinc-300">
                  General
                </span>
              )}
            </div>

            {formattedPrice && (
              <span className="shrink-0 text-[15px] font-medium tabular-nums text-white sm:text-base">
                {formattedPrice}
              </span>
            )}
          </div>

          {/* Wish Name */}
          <h3
            title={wish.name}
            className={`truncate font-sans text-[15px] font-medium leading-snug ${isGot
                ? "text-zinc-400 line-through decoration-zinc-500"
                : "text-white"
              }`}
          >
            {wish.name}
          </h3>

          {/* Optional Description */}
          {wish.description && (
            <p className="line-clamp-1 text-xs leading-relaxed text-zinc-400 sm:line-clamp-2">
              {wish.description}
            </p>
          )}
        </div>

        {/* Footer: Priority icon + Action Pills */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <span
            title={priority.label}
            className="inline-flex min-w-0 items-center gap-1.5 text-[11px] text-zinc-400"
          >
            <PriorityIcon
              priority={wish.priority}
              className="h-3 w-3 shrink-0"
            />
            <span className="truncate">{priority.label}</span>
          </span>

          {(safeLink || allowComments) && (
            <div className="flex shrink-0 items-center gap-1.5">
              {allowComments && (
                <button
                  type="button"
                  onClick={onOpenComments}
                  className="inline-flex h-7 items-center gap-1 rounded-full bg-white/[0.07] px-2.5 text-[11px] font-medium text-zinc-200 transition hover:bg-white/[0.14] hover:text-white active:scale-95"
                >
                  <MessageSquare className="h-3 w-3" />
                  <span>{commentCount > 0 ? commentCount : "Note"}</span>
                </button>
              )}

              {safeLink && (
                <a
                  href={safeLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-7 items-center gap-1 rounded-full bg-accent px-2.5 text-[11px] font-semibold text-accent-foreground transition hover:bg-accent-hover active:scale-95"
                >
                  <span>View</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
