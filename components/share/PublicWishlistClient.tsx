"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  CheckCircle2,
  ExternalLink,
  Gift,
  Loader2,
  MessageSquare,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import {
  PRIORITY_CONFIG,
  formatPrice,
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
      <div className="mx-auto max-w-6xl px-4 pt-4 sm:px-6 sm:pt-6">
        {/* Warm orange-to-red gradient header with owner's avatar & name */}
        <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-header-from via-[#9A2E14] to-header-to p-6 shadow-xl shadow-black/40 sm:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              {owner.avatar_url && !avatarFailed ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={owner.avatar_url}
                  alt={owner.name}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="h-16 w-16 shrink-0 rounded-2xl border-2 border-white/25 object-cover shadow-lg sm:h-20 sm:w-20"
                />
              ) : (
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-white/25 bg-black/25 font-display text-2xl tracking-wide text-white shadow-lg sm:h-20 sm:w-20 sm:text-3xl">
                  {getInitials(owner.name)}
                </div>
              )}

              <div className="min-w-0">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-black/25 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-amber-200 backdrop-blur-sm">
                  <Sparkles className="h-3 w-3" />
                  <span>WishNest</span>
                </span>
                <h1 className="mt-2 truncate font-display text-3xl uppercase tracking-wide text-white sm:text-4xl">
                  {owner.name}&apos;s Wishlist
                </h1>
                <p className="mt-1 text-sm text-orange-100/85">
                  {wishes.length} {wishWord} shared with you
                  {allowComments ? " · Feel free to leave a note!" : ""}
                </p>
              </div>
            </div>

            <Link
              href="/login"
              className="inline-flex w-fit items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-xs font-semibold text-accent-foreground shadow-sm transition hover:bg-accent-hover active:scale-[0.98] sm:text-sm"
            >
              <Gift className="h-4 w-4" />
              <span>Create your own wishlist</span>
            </Link>
          </div>
        </header>

        {/* Category Filter Chips (when 2+ categories exist) */}
        {visibleCategories.length > 1 && (
          <nav
            aria-label="Filter shared wishes by category"
            className="no-scrollbar mt-6 flex items-center gap-2 overflow-x-auto pb-1"
          >
            <button
              type="button"
              onClick={() => setSelectedCategoryId("all")}
              aria-pressed={selectedCategoryId === "all"}
              className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition active:scale-95 sm:text-sm ${
                selectedCategoryId === "all"
                  ? "bg-accent text-accent-foreground"
                  : "border border-border bg-card text-zinc-300 hover:bg-card-hover hover:text-white"
              }`}
            >
              All ({wishes.length})
            </button>

            {visibleCategories.map((category) => {
              const isActive = selectedCategoryId === category.id;
              return (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => setSelectedCategoryId(category.id)}
                  aria-pressed={isActive}
                  style={
                    isActive
                      ? undefined
                      : { borderColor: `${category.color}40` }
                  }
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition active:scale-95 sm:text-sm ${
                    isActive
                      ? "border-accent bg-accent font-semibold text-accent-foreground"
                      : "bg-card text-zinc-200 hover:bg-card-hover hover:text-white"
                  }`}
                >
                  <span aria-hidden="true">{category.emoji}</span>
                  <span>{category.name}</span>
                </button>
              );
            })}
          </nav>
        )}

        {/* Read-only Wishes Grid OR Empty State */}
        <main className="mt-6">
          {filteredWishes.length > 0 ? (
            <section
              aria-label={`${owner.name}'s wishes`}
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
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
            <section className="flex flex-col items-center justify-center rounded-2xl border border-border bg-card px-6 py-16 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/15 text-accent">
                <Gift className="h-7 w-7" />
              </div>
              <h2 className="mt-4 font-display text-2xl tracking-wide text-white">
                NO WISHES YET
              </h2>
              <p className="mt-2 max-w-md text-sm text-zinc-400">
                {owner.name} hasn&apos;t added any wishes to this shared list
                yet. Check back soon!
              </p>
            </section>
          )}
        </main>
      </div>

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
          <div className="flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-border bg-card shadow-2xl sm:rounded-2xl">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">
                  Comments
                </p>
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
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Existing Comments List */}
            <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
              {activeWishComments.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-background/50 px-4 py-8 text-center">
                  <MessageSquare className="mx-auto h-6 w-6 text-zinc-500" />
                  <p className="mt-2 text-sm font-medium text-zinc-300">
                    No comments yet
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-500">
                    Be the first to leave a note for {owner.name}!
                  </p>
                </div>
              ) : (
                activeWishComments.map((comment) => (
                  <div
                    key={comment.id}
                    className="rounded-xl border border-border bg-background/80 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-accent">
                        {comment.author_name}
                      </span>
                      <span className="text-[11px] text-zinc-400">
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
              className="space-y-3 border-t border-border bg-[#151518] px-5 py-4"
            >
              {formError && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-200"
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
                  className="mb-1 block text-xs font-medium text-zinc-300"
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
                  className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label
                    htmlFor="comment-body"
                    className="text-xs font-medium text-zinc-300"
                  >
                    Message
                  </label>
                  <span className="text-[11px] text-zinc-400">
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
                  className="w-full resize-none rounded-xl border border-border bg-background px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-accent-foreground transition hover:bg-accent-hover active:scale-[0.98] disabled:opacity-50"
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
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition-all duration-200 hover:-translate-y-0.5 hover:border-zinc-700 hover:shadow-lg hover:shadow-black/30">
      {/* Photo Banner */}
      <div className="relative h-48 w-full overflow-hidden bg-zinc-900">
        {showImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={wish.image_url!}
            alt={wish.name}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 ${
              isGot ? "opacity-75 grayscale-[30%]" : ""
            }`}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-zinc-800/80 to-zinc-900">
            <Gift className="h-10 w-10 text-zinc-600" />
          </div>
        )}

        {isGot && (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-emerald-500/90 px-2.5 py-1 text-xs font-semibold text-zinc-950 shadow-sm">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Got it</span>
          </span>
        )}
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col justify-between gap-3 p-4">
        <div className="space-y-2">
          {/* Category Pill + Optional Price */}
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              {wish.category ? (
                <span
                  style={{
                    backgroundColor: `${wish.category.color}22`,
                    borderColor: `${wish.category.color}55`,
                    color: wish.category.color,
                  }}
                  className="inline-flex max-w-full items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium"
                >
                  <span className="shrink-0">{wish.category.emoji}</span>
                  <span className="truncate">{wish.category.name}</span>
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full border border-zinc-700 bg-zinc-800/80 px-2.5 py-0.5 text-[11px] font-medium text-zinc-400">
                  Wish
                </span>
              )}
            </div>

            {formattedPrice && (
              <span className="shrink-0 text-base font-bold text-white">
                {formattedPrice}
              </span>
            )}
          </div>

          {/* Wish Name */}
          <h3
            title={wish.name}
            className={`line-clamp-2 font-sans text-base font-semibold leading-snug ${
              isGot
                ? "text-zinc-300 line-through decoration-zinc-500"
                : "text-white"
            }`}
          >
            {wish.name}
          </h3>

          {/* Optional Description */}
          {wish.description && (
            <p className="line-clamp-3 text-xs leading-relaxed text-zinc-400">
              {wish.description}
            </p>
          )}
        </div>

        {/* Footer: Priority Badge + Action Buttons */}
        <div className="space-y-3 border-t border-border/60 pt-3">
          <div>
            <span
              style={{
                backgroundColor: `${priority.color}1F`,
                borderColor: `${priority.color}4D`,
                color: priority.color,
              }}
              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium"
            >
              <span aria-hidden="true">{priority.emoji}</span>
              <span>{priority.label}</span>
            </span>
          </div>

          {(safeLink || allowComments) && (
            <div className="flex items-center gap-2">
              {safeLink && (
                <a
                  href={safeLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-accent px-3 py-2 text-xs font-semibold text-accent-foreground transition hover:bg-accent-hover active:scale-[0.98]"
                >
                  <span>Open link</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}

              {allowComments && (
                <button
                  type="button"
                  onClick={onOpenComments}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:border-accent/60 hover:text-accent active:scale-[0.98] ${
                    safeLink ? "shrink-0" : "flex-1"
                  }`}
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>
                    {commentCount > 0
                      ? commentCount
                      : safeLink
                      ? "Note"
                      : "Add comment"}
                  </span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
