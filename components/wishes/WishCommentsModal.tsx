"use client";

import { useEffect } from "react";
import { Loader2, MessageSquare, Trash2, X } from "lucide-react";
import { formatCommentTime } from "@/lib/validations/share";
import type { WishWithCategory } from "@/lib/wishes";
import type { Comment } from "@/types/database";

interface WishCommentsModalProps {
  wish: WishWithCategory | null;
  comments: Comment[];
  deletingCommentId: string | null;
  onClose: () => void;
  onDeleteComment: (comment: Comment) => void;
}

/**
 * Modal shown on the owner's /list page when they tap a wish's comment badge.
 * Lets the owner read friends' notes and delete any unwanted comment.
 */
export default function WishCommentsModal({
  wish,
  comments,
  deletingCommentId,
  onClose,
  onDeleteComment,
}: WishCommentsModalProps) {
  useEffect(() => {
    if (!wish) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [wish, onClose]);

  if (!wish) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="owner-comments-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="flex max-h-[82vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-border bg-card shadow-2xl sm:rounded-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">
              Friend comments ({comments.length})
            </p>
            <h2
              id="owner-comments-title"
              className="truncate font-sans text-base font-semibold text-white"
            >
              {wish.name}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close comments"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Comments List */}
        <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
          {comments.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-background/50 px-4 py-8 text-center">
              <MessageSquare className="mx-auto h-6 w-6 text-zinc-500" />
              <p className="mt-2 text-sm text-zinc-400">
                No comments left on this wish.
              </p>
            </div>
          ) : (
            comments.map((comment) => {
              const isDeleting = deletingCommentId === comment.id;
              return (
                <div
                  key={comment.id}
                  className="rounded-xl border border-border bg-background/80 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-accent">
                        {comment.author_name}
                      </span>
                      <span className="text-[11px] text-zinc-500">
                        {formatCommentTime(comment.created_at)}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={() => onDeleteComment(comment)}
                      title="Delete comment"
                      aria-label={`Delete comment by ${comment.author_name}`}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-red-500/15 hover:text-red-400 disabled:opacity-50"
                    >
                      {isDeleting ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>

                  <p className="mt-1.5 whitespace-pre-wrap break-words text-sm text-zinc-200">
                    {comment.body}
                  </p>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
