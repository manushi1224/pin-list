"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";
import {
  ArrowUpDown,
  CheckCircle2,
  GripVertical,
  Heart,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Wallet,
  X,
} from "lucide-react";
import {
  deleteWish,
  deleteWishComment,
  reorderWishes,
  toggleWishStatus,
} from "@/app/(app)/list/actions";
import DeleteWishModal from "@/components/wishes/DeleteWishModal";
import SortableWishCard from "@/components/wishes/SortableWishCard";
import WishCommentsModal from "@/components/wishes/WishCommentsModal";
import {
  PRIORITY_CONFIG,
  formatTotalBudget,
  type SortOption,
  type WishWithCategory,
} from "@/lib/wishes";
import type { Category, Comment, WishStatus } from "@/types/database";

const UNCATEGORIZED_FILTER_ID = "__uncategorized__";

interface WishListClientProps {
  initialWishes: WishWithCategory[];
  initialCommentsByWishId?: Record<string, Comment[]>;
  categories: Category[];
  currency: string;
  loadError: string | null;
}

export default function WishListClient({
  initialWishes,
  initialCommentsByWishId = {},
  categories,
  currency,
  loadError,
}: WishListClientProps) {
  // Keep a local copy so status updates, deletes, and drag-reorders feel instant
  const [wishes, setWishes] = useState<WishWithCategory[]>(initialWishes);
  const [commentsByWishId, setCommentsByWishId] = useState<
    Record<string, Comment[]>
  >(initialCommentsByWishId);
  const [activeCommentWish, setActiveCommentWish] =
    useState<WishWithCategory | null>(null);
  const [deletingCommentId, setDeletingCommentId] = useState<string | null>(
    null
  );
  const [activeStatus, setActiveStatus] = useState<WishStatus>("wanted");
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [sortBy, setSortBy] = useState<SortOption>("priority");

  const [busyWishId, setBusyWishId] = useState<string | null>(null);
  const [wishToDelete, setWishToDelete] = useState<WishWithCategory | null>(
    null
  );
  const [isDeleting, setIsDeleting] = useState(false);

  // Sync local list if server refreshes props (e.g. after editing a category in Settings)
  useEffect(() => {
    setWishes(initialWishes);
  }, [initialWishes]);

  useEffect(() => {
    setCommentsByWishId(initialCommentsByWishId);
  }, [initialCommentsByWishId]);

  // If the selected category was deleted in Settings, reset back to "all"
  useEffect(() => {
    if (
      selectedCategoryId !== "all" &&
      selectedCategoryId !== UNCATEGORIZED_FILTER_ID &&
      !categories.some((c) => c.id === selectedCategoryId)
    ) {
      setSelectedCategoryId("all");
    }
  }, [categories, selectedCategoryId]);

  // Configure pointer + keyboard sensors for dnd-kit
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 6,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Counts for the Wanted / Got it toggle tabs
  const wantedCount = useMemo(
    () => wishes.filter((w) => w.status === "wanted").length,
    [wishes]
  );
  const gotCount = useMemo(
    () => wishes.filter((w) => w.status === "got").length,
    [wishes]
  );

  // Check if any wishes are Uncategorized so we can show an "Uncategorized" chip
  const hasUncategorizedWishes = useMemo(
    () => wishes.some((w) => w.category_id === null),
    [wishes]
  );

  const hasActiveFilters =
    selectedCategoryId !== "all" || searchQuery.trim().length > 0;

  // Enable drag-to-reorder when viewing the full Priority-sorted list
  const isDragEnabled = sortBy === "priority" && !hasActiveFilters;

  // Filter and sort wishes based on active tab, category chip, search query, and sort order
  const visibleWishes = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    const filtered = wishes.filter((wish) => {
      if (wish.status !== activeStatus) return false;

      if (selectedCategoryId === UNCATEGORIZED_FILTER_ID) {
        if (wish.category_id !== null) return false;
      } else if (
        selectedCategoryId !== "all" &&
        wish.category_id !== selectedCategoryId
      ) {
        return false;
      }

      if (normalizedQuery) {
        const nameMatch = wish.name.toLowerCase().includes(normalizedQuery);
        const descMatch = (wish.description ?? "")
          .toLowerCase()
          .includes(normalizedQuery);
        const categoryMatch = (wish.category?.name ?? "uncategorized")
          .toLowerCase()
          .includes(normalizedQuery);

        if (!nameMatch && !descMatch && !categoryMatch) {
          return false;
        }
      }

      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "priority") {
        const rankDiff =
          PRIORITY_CONFIG[a.priority].rank - PRIORITY_CONFIG[b.priority].rank;
        if (rankDiff !== 0) return rankDiff;

        const posDiff = (a.position ?? 0) - (b.position ?? 0);
        if (posDiff !== 0) return posDiff;

        return (
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
      }

      if (sortBy === "price_asc") {
        // Put wishes without a price at the end
        const priceA =
          a.price === null ? Number.POSITIVE_INFINITY : Number(a.price);
        const priceB =
          b.price === null ? Number.POSITIVE_INFINITY : Number(b.price);
        return priceA - priceB;
      }

      if (sortBy === "price_desc") {
        // Put wishes without a price at the end
        const priceA =
          a.price === null ? Number.NEGATIVE_INFINITY : Number(a.price);
        const priceB =
          b.price === null ? Number.NEGATIVE_INFINITY : Number(b.price);
        return priceB - priceA;
      }

      // "newest"
      return (
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    });
  }, [wishes, activeStatus, selectedCategoryId, searchQuery, sortBy]);

  // Budget summary for the currently visible wishes
  const totalAmount = useMemo(() => {
    return visibleWishes.reduce((sum, wish) => {
      return sum + (wish.price !== null ? Number(wish.price) : 0);
    }, 0);
  }, [visibleWishes]);

  const unpricedCount = useMemo(
    () => visibleWishes.filter((w) => w.price === null).length,
    [visibleWishes]
  );

  // ---- Drag-to-reorder within the same priority ----
  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const activeWish = visibleWishes.find((w) => w.id === active.id);
    const overWish = visibleWishes.find((w) => w.id === over.id);
    if (!activeWish || !overWish) return;

    // Only allow reordering within the SAME priority level
    if (activeWish.priority !== overWish.priority) {
      toast.info("You can reorder wishes within the same priority level.");
      return;
    }

    const priorityGroup = visibleWishes.filter(
      (w) => w.priority === activeWish.priority
    );
    const oldIndex = priorityGroup.findIndex((w) => w.id === activeWish.id);
    const newIndex = priorityGroup.findIndex((w) => w.id === overWish.id);
    if (oldIndex === -1 || newIndex === -1 || oldIndex === newIndex) return;

    const reorderedGroup = arrayMove(priorityGroup, oldIndex, newIndex);
    const orderedIds = reorderedGroup.map((w) => w.id);
    const newPositionById = new Map<string, number>(
      orderedIds.map((id, idx) => [id, idx])
    );

    // Optimistic update
    const previousWishes = wishes;
    setWishes((current) =>
      current.map((item) =>
        newPositionById.has(item.id)
          ? { ...item, position: newPositionById.get(item.id)! }
          : item
      )
    );

    const result = await reorderWishes(activeWish.priority, orderedIds);
    if (result.error) {
      setWishes(previousWishes);
      toast.error(result.error);
      return;
    }

    toast.success("Wish order saved!");
  }

  async function handleToggleStatus(wish: WishWithCategory) {
    const nextStatus: WishStatus = wish.status === "got" ? "wanted" : "got";
    setBusyWishId(wish.id);

    // Optimistic update
    const previousWishes = wishes;
    setWishes((current) =>
      current.map((item) =>
        item.id === wish.id ? { ...item, status: nextStatus } : item
      )
    );

    const result = await toggleWishStatus(wish.id, nextStatus);
    setBusyWishId(null);

    if (result.error) {
      // Roll back if the database update failed
      setWishes(previousWishes);
      toast.error(result.error);
      return;
    }

    toast.success(
      nextStatus === "got"
        ? `Marked "${wish.name}" as Got it!`
        : `Moved "${wish.name}" back to Wanted.`
    );
  }

  async function handleConfirmDelete() {
    if (!wishToDelete) return;

    const targetWish = wishToDelete;
    setIsDeleting(true);

    const result = await deleteWish(targetWish.id);
    setIsDeleting(false);

    if (result.error) {
      toast.error(result.error);
      return;
    }

    setWishes((current) =>
      current.filter((item) => item.id !== targetWish.id)
    );
    setWishToDelete(null);
    toast.success(`Deleted "${targetWish.name}".`);
  }

  async function handleDeleteComment(comment: Comment) {
    setDeletingCommentId(comment.id);
    const result = await deleteWishComment(comment.id);
    setDeletingCommentId(null);

    if (result.error) {
      toast.error(result.error);
      return;
    }

    setCommentsByWishId((prev) => ({
      ...prev,
      [comment.wish_id]: (prev[comment.wish_id] ?? []).filter(
        (c) => c.id !== comment.id
      ),
    }));
    toast.success("Comment deleted.");
  }

  function clearFilters() {
    setSelectedCategoryId("all");
    setSearchQuery("");
  }

  const wishWord = visibleWishes.length === 1 ? "wish" : "wishes";

  return (
    <div className="space-y-5 px-4 md:px-0">
      {/* Error banner (server load error) */}
      {loadError && (
        <div
          role="alert"
          className="rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200"
        >
          {loadError}
        </div>
      )}

      {/* Top Row: Budget Summary + "Wanted" / "Got it" Tab Toggle */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* Budget Summary */}
        <div className="flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
            <Wallet className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white sm:text-base">
              Total:{" "}
              <span className="text-accent">
                {formatTotalBudget(totalAmount, currency)}
              </span>{" "}
              for {visibleWishes.length} {wishWord}
            </p>
            {unpricedCount > 0 && (
              <p className="text-xs text-zinc-400">
                {unpricedCount}{" "}
                {unpricedCount === 1 ? "wish has" : "wishes have"} no price set
              </p>
            )}
          </div>
        </div>

        {/* Status Tab Toggle ("Wanted" vs "Got it") */}
        <div
          role="tablist"
          aria-label="Wish status filter"
          className="grid grid-cols-2 rounded-xl border border-border bg-card p-1 sm:inline-flex"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeStatus === "wanted"}
            onClick={() => setActiveStatus("wanted")}
            className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all duration-150 active:scale-[0.98] sm:text-sm ${
              activeStatus === "wanted"
                ? "bg-accent text-accent-foreground shadow-sm"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <Heart className="h-3.5 w-3.5" />
            <span>Wanted</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[11px] ${
                activeStatus === "wanted"
                  ? "bg-black/15 text-accent-foreground"
                  : "bg-zinc-800 text-zinc-300"
              }`}
            >
              {wantedCount}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeStatus === "got"}
            onClick={() => setActiveStatus("got")}
            className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all duration-150 active:scale-[0.98] sm:text-sm ${
              activeStatus === "got"
                ? "bg-accent text-accent-foreground shadow-sm"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Got it</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[11px] ${
                activeStatus === "got"
                  ? "bg-black/15 text-accent-foreground"
                  : "bg-zinc-800 text-zinc-300"
              }`}
            >
              {gotCount}
            </span>
          </button>
        </div>
      </div>

      {/* Horizontally Scrollable Custom Category Filter Chips */}
      <section aria-label="Filter by category">
        <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
          <button
            type="button"
            onClick={() => setSelectedCategoryId("all")}
            aria-pressed={selectedCategoryId === "all"}
            className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition-all duration-150 active:scale-95 sm:text-sm ${
              selectedCategoryId === "all"
                ? "bg-accent text-accent-foreground shadow-sm"
                : "border border-border bg-card text-zinc-300 hover:bg-card-hover hover:text-white"
            }`}
          >
            All
          </button>

          {categories.map((category) => {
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
                    : {
                        borderColor: `${category.color}40`,
                      }
                }
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition-all duration-150 active:scale-95 sm:text-sm ${
                  isActive
                    ? "border-accent bg-accent font-semibold text-accent-foreground shadow-sm"
                    : "bg-card text-zinc-200 hover:bg-card-hover hover:text-white"
                }`}
              >
                <span aria-hidden="true">{category.emoji}</span>
                <span>{category.name}</span>
              </button>
            );
          })}

          {hasUncategorizedWishes && (
            <button
              type="button"
              onClick={() => setSelectedCategoryId(UNCATEGORIZED_FILTER_ID)}
              aria-pressed={selectedCategoryId === UNCATEGORIZED_FILTER_ID}
              className={`shrink-0 rounded-full border px-3.5 py-2 text-xs font-medium transition-all duration-150 active:scale-95 sm:text-sm ${
                selectedCategoryId === UNCATEGORIZED_FILTER_ID
                  ? "border-accent bg-accent font-semibold text-accent-foreground shadow-sm"
                  : "border-zinc-700 bg-card text-zinc-300 hover:bg-card-hover hover:text-white"
              }`}
            >
              Uncategorized
            </button>
          )}

          {/* Quick shortcut to manage custom categories in Settings */}
          <Link
            href="/settings#categories"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-dashed border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-400 transition-all duration-150 hover:border-accent/60 hover:text-accent active:scale-95"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Manage</span>
          </Link>
        </div>
      </section>

      {/* Search Box + Sort Dropdown */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        {/* Search input */}
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search wishes by name, note, or category..."
            aria-label="Search wishes"
            className="w-full rounded-xl border border-border bg-card py-2.5 pl-10 pr-9 text-sm text-white placeholder:text-zinc-500 transition focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-zinc-400 transition hover:bg-card-hover hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Sort dropdown */}
        <div className="relative shrink-0 sm:w-52">
          <ArrowUpDown className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            aria-label="Sort wishes"
            className="w-full appearance-none rounded-xl border border-border bg-card py-2.5 pl-10 pr-8 text-sm font-medium text-white transition focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
          >
            <option value="priority">Sort: Priority</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="newest">Sort: Newest</option>
          </select>
        </div>
      </div>

      {/* Subtle hint when drag-to-reorder is active */}
      {isDragEnabled && visibleWishes.length > 1 && (
        <p className="flex items-center gap-1.5 text-xs text-zinc-400">
          <GripVertical className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
          <span>
            Tip: Drag the handle on a card to reorder wishes within the same
            priority.
          </span>
          <span className="hidden md:inline">
            {" "}
            Press{" "}
            <kbd className="rounded border border-zinc-700 bg-card px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
              N
            </kbd>{" "}
            to add a wish.
          </span>
        </p>
      )}

      {/* Wishes List / Grid OR Contextual Empty State */}
      {visibleWishes.length > 0 ? (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={visibleWishes.map((w) => w.id)}
            strategy={rectSortingStrategy}
          >
            <section
              aria-label={
                activeStatus === "wanted" ? "Wanted wishes" : "Fulfilled wishes"
              }
              className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
            >
              {visibleWishes.map((wish) => (
                <SortableWishCard
                  key={wish.id}
                  wish={wish}
                  commentCount={(commentsByWishId[wish.id] ?? []).length}
                  isBusy={busyWishId === wish.id}
                  isDragEnabled={isDragEnabled}
                  onToggleStatus={handleToggleStatus}
                  onRequestDelete={setWishToDelete}
                  onOpenComments={setActiveCommentWish}
                />
              ))}
            </section>
          </SortableContext>
        </DndContext>
      ) : hasActiveFilters ? (
        // Empty state: active search or category filter returned no matches
        <section className="flex flex-col items-center justify-center rounded-2xl border border-border bg-card px-6 py-12 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-800 text-zinc-300">
            <Search className="h-6 w-6" />
          </div>
          <h2 className="mt-4 font-display text-2xl tracking-wide text-white">
            NO MATCHING WISHES
          </h2>
          <p className="mt-2 max-w-md text-sm text-zinc-400">
            We couldn&apos;t find any{" "}
            {activeStatus === "got" ? "fulfilled " : ""}wishes matching your
            current filter or search.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-5 inline-flex items-center gap-2 rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-semibold text-white transition-all duration-150 hover:bg-card-hover active:scale-[0.98]"
          >
            Clear filters
          </button>
        </section>
      ) : activeStatus === "got" ? (
        // Empty state: no fulfilled wishes yet
        <section className="flex flex-col items-center justify-center rounded-2xl border border-border bg-card px-6 py-14 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <h2 className="mt-4 font-display text-2xl tracking-wide text-white sm:text-3xl">
            NO FULFILLED WISHES YET
          </h2>
          <p className="mt-2 max-w-md text-sm text-zinc-400">
            When you buy or receive something from your wishlist, mark it as
            &quot;Got it&quot; from the card menu and it will show up here.
          </p>
          <button
            type="button"
            onClick={() => setActiveStatus("wanted")}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-accent-foreground transition-all duration-150 hover:bg-accent-hover active:scale-[0.98]"
          >
            Back to Wanted
          </button>
        </section>
      ) : (
        // Empty state: brand-new user with zero wanted wishes
        <section className="flex flex-col items-center justify-center rounded-2xl border border-border bg-card px-6 py-14 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/15 text-accent">
            <Sparkles className="h-7 w-7" />
          </div>
          <h2 className="mt-4 font-display text-2xl tracking-wide text-white sm:text-3xl">
            YOUR WISHLIST IS EMPTY
          </h2>
          <p className="mt-2 max-w-md text-sm text-zinc-400">
            Save gift ideas, gadgets, books, or dream purchases with photos,
            prices, and priority levels.
          </p>
          <Link
            href="/add"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-accent-foreground transition-all duration-150 hover:bg-accent-hover active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            <span>Add your first wish</span>
          </Link>
        </section>
      )}

      {/* Delete confirmation dialog */}
      <DeleteWishModal
        wish={wishToDelete}
        isDeleting={isDeleting}
        onCancel={() => setWishToDelete(null)}
        onConfirm={handleConfirmDelete}
      />

      {/* Friend comments modal for the owner */}
      <WishCommentsModal
        wish={activeCommentWish}
        comments={
          activeCommentWish ? commentsByWishId[activeCommentWish.id] ?? [] : []
        }
        deletingCommentId={deletingCommentId}
        onClose={() => setActiveCommentWish(null)}
        onDeleteComment={handleDeleteComment}
      />
    </div>
  );
}
