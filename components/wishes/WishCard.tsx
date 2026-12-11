"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ExternalLink,
  Gift,
  GripVertical,
  MessageSquare,
  MoreVertical,
  Pencil,
  RotateCcw,
  Trash2,
} from "lucide-react";
import {
  PRIORITY_CONFIG,
  formatPrice,
  getSafeExternalUrl,
  type WishWithCategory,
} from "@/lib/wishes";

interface WishCardProps {
  wish: WishWithCategory;
  commentCount?: number;
  isBusy: boolean;
  onToggleStatus: (wish: WishWithCategory) => void;
  onRequestDelete: (wish: WishWithCategory) => void;
  onOpenComments?: (wish: WishWithCategory) => void;
  /** Optional dnd-kit drag handle attributes + listeners */
  dragHandleProps?: Record<string, unknown>;
  isDragging?: boolean;
}

export default function WishCard({
  wish,
  commentCount = 0,
  isBusy,
  onToggleStatus,
  onRequestDelete,
  onOpenComments,
  dragHandleProps,
  isDragging = false,
}: WishCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const priority = PRIORITY_CONFIG[wish.priority];
  const formattedPrice = formatPrice(wish.price, wish.currency);
  const safeLink = getSafeExternalUrl(wish.link);
  const isGot = wish.status === "got";
  const showImage = Boolean(wish.image_url && !imageFailed);

  // Close the 3-dot menu on outside click or Escape key
  useEffect(() => {
    if (!menuOpen) return;

    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  return (
    <article
      className={`group relative flex flex-row gap-3.5 rounded-2xl border bg-card p-3 transition-all duration-200 motion-reduce:transition-none motion-reduce:transform-none sm:flex-col sm:gap-0 sm:p-0 ${
        isDragging
          ? "z-40 border-accent/80 shadow-2xl shadow-black/60 ring-2 ring-accent/60"
          : "border-border hover:-translate-y-0.5 hover:border-zinc-700 hover:bg-card-hover/60 hover:shadow-lg hover:shadow-black/30"
      } ${isBusy ? "pointer-events-none opacity-60" : ""} ${
        menuOpen ? "z-30" : isDragging ? "z-40" : "z-0"
      }`}
    >
      {/* Thumbnail image (square on mobile, 4:3 banner on desktop grid) */}
      <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-zinc-900 sm:h-44 sm:w-full sm:rounded-b-none sm:rounded-t-2xl">
        {showImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={wish.image_url!}
            alt={wish.name}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none motion-reduce:transform-none ${
              isGot ? "opacity-75 grayscale-[30%]" : ""
            }`}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-zinc-800/80 to-zinc-900">
            <Gift className="h-8 w-8 text-zinc-600 sm:h-10 sm:w-10" />
          </div>
        )}

        {/* Fulfilled badge overlaid on image when wish is in "Got it" */}
        {isGot && (
          <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-emerald-500/90 px-2 py-0.5 text-[10px] font-semibold text-zinc-950 shadow-sm backdrop-blur-sm sm:text-xs">
            <CheckCircle2 className="h-3 w-3" />
            <span>Got it</span>
          </span>
        )}
      </div>

      {/* Card body */}
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 sm:p-4">
        <div className="space-y-1.5">
          {/* Top row: Category pill + Price + Drag Handle + Actions menu */}
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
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
                  Uncategorized
                </span>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-0.5">
              {formattedPrice && (
                <span className="mr-0.5 text-sm font-bold text-white sm:text-base">
                  {formattedPrice}
                </span>
              )}

              {/* Drag handle (visible when sorting by Priority) */}
              {dragHandleProps && (
                <button
                  type="button"
                  {...dragHandleProps}
                  title="Drag to reorder within this priority"
                  aria-label={`Reorder ${wish.name}`}
                  className="flex h-7 w-7 cursor-grab touch-none items-center justify-center rounded-lg text-zinc-400 transition hover:bg-zinc-800 hover:text-white active:cursor-grabbing"
                >
                  <GripVertical className="h-4 w-4" aria-hidden="true" />
                </button>
              )}

              {/* 3-dot card actions menu */}
              <div ref={menuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setMenuOpen((prev) => !prev)}
                  aria-label={`Actions for ${wish.name}`}
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-zinc-800 hover:text-white active:scale-95"
                >
                  <MoreVertical className="h-4 w-4" />
                </button>

                {menuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 top-8 z-40 w-48 overflow-hidden rounded-xl border border-border bg-[#161619] p-1.5 shadow-2xl"
                  >
                    <Link
                      href={`/wish/${wish.id}/edit`}
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-zinc-200 transition hover:bg-card-hover hover:text-white"
                    >
                      <Pencil className="h-3.5 w-3.5 text-zinc-400" />
                      <span>Edit wish</span>
                    </Link>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onToggleStatus(wish);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-zinc-200 transition hover:bg-card-hover hover:text-white"
                    >
                      {isGot ? (
                        <>
                          <RotateCcw className="h-3.5 w-3.5 text-accent" />
                          <span>Move to Wanted</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                          <span>Mark as &quot;Got it&quot;</span>
                        </>
                      )}
                    </button>

                    <div className="my-1 border-t border-border" />

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onRequestDelete(wish);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-red-400 transition hover:bg-red-500/10 hover:text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Wish name (truncated to 1 line) */}
          <h3
            title={wish.name}
            className={`truncate font-sans text-sm font-semibold tracking-normal sm:text-base ${
              isGot
                ? "text-zinc-300 line-through decoration-zinc-500"
                : "text-white"
            }`}
          >
            {wish.name}
          </h3>

          {/* Short description (up to 2 lines) */}
          {wish.description && (
            <p className="line-clamp-2 text-xs leading-relaxed text-zinc-400">
              {wish.description}
            </p>
          )}
        </div>

        {/* Footer row: Priority badge + friend comments pill + optional "Open link" button */}
        <div className="flex items-center justify-between gap-2 pt-1 sm:border-t sm:border-border/60 sm:pt-3">
          <span
            style={{
              backgroundColor: `${priority.color}1F`,
              borderColor: `${priority.color}4D`,
              color: priority.color,
            }}
            className="inline-flex min-w-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium"
          >
            <span className="shrink-0" aria-hidden="true">
              {priority.emoji}
            </span>
            <span className="truncate">{priority.label}</span>
          </span>

          <div className="flex shrink-0 items-center gap-1.5">
            {commentCount > 0 && onOpenComments && (
              <button
                type="button"
                onClick={() => onOpenComments(wish)}
                title={`View ${commentCount} friend ${
                  commentCount === 1 ? "comment" : "comments"
                }`}
                aria-label={`View ${commentCount} comments on ${wish.name}`}
                className="inline-flex h-8 items-center gap-1 rounded-xl border border-accent/40 bg-accent/10 px-2.5 text-xs font-semibold text-accent transition-all duration-150 hover:bg-accent/20 active:scale-95"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                <span>{commentCount}</span>
              </button>
            )}

            {safeLink && (
              <a
                href={safeLink}
                target="_blank"
                rel="noopener noreferrer"
                title="Open link"
                aria-label={`Open link for ${wish.name}`}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-border bg-background/70 text-zinc-300 transition-all duration-150 hover:border-accent/60 hover:bg-accent/15 hover:text-accent active:scale-95"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
