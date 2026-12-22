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
import CategoryIcon from "@/components/ui/CategoryIcon";
import PriorityIcon from "@/components/ui/PriorityIcon";
import {
  PRIORITY_CONFIG,
  formatPrice,
  getPillTextColor,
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
      className={`group relative flex h-full flex-row gap-3.5 rounded-2xl bg-card p-3 transition-all duration-200 motion-reduce:transition-none motion-reduce:transform-none sm:flex-col sm:gap-0 sm:p-0 ${isDragging
          ? "z-40 bg-[#242429] shadow-2xl shadow-black/70 ring-2 ring-accent/70"
          : "hover:-translate-y-0.5 hover:bg-[#232328] hover:shadow-xl hover:shadow-black/35"
        } ${isBusy ? "pointer-events-none opacity-60" : ""} ${menuOpen ? "z-30" : isDragging ? "z-40" : "z-0"
        }`}
    >
      {/* Thumbnail image (crisp square on mobile like reference, 4:3 on desktop grid) */}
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
            className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:transform-none ${isGot ? "opacity-70 grayscale-[35%]" : ""
              }`}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-zinc-900/90">
            <Gift className="h-7 w-7 text-zinc-600 sm:h-9 sm:w-9" />
          </div>
        )}

        {/* Fulfilled badge overlaid on image when wish is in "Got it" */}
        {isGot && (
          <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-emerald-400 px-2 py-0.5 text-[10px] font-semibold text-zinc-950 shadow-sm sm:text-xs">
            <CheckCircle2 className="h-3 w-3" />
            <span>Got it</span>
          </span>
        )}
      </div>

      {/* Card body */}
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-1.5 sm:gap-3 sm:p-4">
        <div className="space-y-1">
          {/* Top row: Solid high-contrast category pill + clean Price */}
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

          {/* Wish name (1 line truncated) */}
          <h3
            title={wish.name}
            className={`truncate font-sans text-[15px] font-medium leading-snug tracking-normal ${isGot
                ? "text-zinc-400 line-through decoration-zinc-500"
                : "text-white"
              }`}
          >
            {wish.name}
          </h3>

          {/* Short description (1 line on mobile like reference, 2 lines on desktop) */}
          {wish.description && (
            <p className="line-clamp-1 text-xs leading-relaxed text-zinc-400 sm:line-clamp-2">
              {wish.description}
            </p>
          )}
        </div>

        {/* Quiet footer row: priority icon + unobtrusive actions */}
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

          <div className="flex shrink-0 items-center gap-0.5">
            {commentCount > 0 && onOpenComments && (
              <button
                type="button"
                onClick={() => onOpenComments(wish)}
                title={`View ${commentCount} friend ${commentCount === 1 ? "comment" : "comments"
                  }`}
                aria-label={`View ${commentCount} comments on ${wish.name}`}
                className="inline-flex h-7 items-center gap-1 rounded-full bg-accent/15 px-2 text-[11px] font-semibold text-accent transition-all duration-150 hover:bg-accent/25 active:scale-95"
              >
                <MessageSquare className="h-3 w-3" />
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
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-400 transition hover:bg-white/[0.08] hover:text-white active:scale-95"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}

            {/* Drag handle (subtle; brightens on hover/focus) */}
            {dragHandleProps && (
              <button
                type="button"
                {...dragHandleProps}
                title="Drag to reorder within this priority"
                aria-label={`Reorder ${wish.name}`}
                className="flex h-7 w-7 cursor-grab touch-none items-center justify-center rounded-full text-zinc-500 transition hover:bg-white/[0.08] hover:text-white focus-visible:opacity-100 active:cursor-grabbing sm:opacity-0 sm:group-hover:opacity-100"
              >
                <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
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
                className="flex h-7 w-7 items-center justify-center rounded-full text-zinc-400 transition hover:bg-white/[0.08] hover:text-white active:scale-95"
              >
                <MoreVertical className="h-3.5 w-3.5" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute bottom-8 right-0 z-40 w-44 overflow-hidden rounded-2xl bg-[#161619] p-1.5 shadow-2xl ring-1 ring-white/10"
                >
                  <Link
                    href={`/wish/${wish.id}/edit`}
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-zinc-200 transition hover:bg-white/[0.07] hover:text-white"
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
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-zinc-200 transition hover:bg-white/[0.07] hover:text-white"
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

                  <div className="my-1 border-t border-white/[0.06]" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onRequestDelete(wish);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-red-400 transition hover:bg-red-500/10 hover:text-red-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
