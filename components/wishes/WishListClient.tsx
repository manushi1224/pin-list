"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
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
  Gift,
  Plus,
  Search,
  SlidersHorizontal,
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
import { trackEvent } from "@/lib/analytics";
import {
  PRIORITY_CONFIG,
  formatTotalBudget,
  type SortOption,
  type WishWithCategory,
} from "@/lib/wishes";
import type { Category, Comment, WishStatus } from "@/types/database";

const UNCATEGORIZED_FILTER_ID = "__uncategorized__";

interface WishListClientProps {
  header?: ReactNode;
  initialWishes: WishWithCategory[];
  initialCommentsByWishId?: Record<string, Comment[]>;
  categories: Category[];
  currency: string;
  loadError: string | null;
}

export default function WishListClient({
  header,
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
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<SortOption>("priority");
  const searchInputRef = useRef<HTMLInputElement>(null);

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

    if (nextStatus === "got") {
      trackEvent("wish_marked_got");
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
    setIsSearchOpen(false);
  }

  function handleToggleSearch() {
    if (isSearchOpen && !searchQuery) {
      setIsSearchOpen(false);
      return;
    }
    setIsSearchOpen(true);
    setTimeout(() => searchInputRef.current?.focus(), 0);
  }

  const wishWord = visibleWishes.length === 1 ? "wish" : "wishes";

  return (
    <div className="relative">
      {/* Seamless warm terracotta top fade behind Header + Category Chips (no hard box seam) */}
      <div
        className="relative z-20 pb-4 md:rounded-t-3xl"
        style={{
          background:
            "linear-gradient(180deg, #C83E1B 0%, rgba(168, 52, 22, 0.55) 58%, rgba(14, 14, 16, 0) 100%)",
        }}
      >
        {header}

        {/* Horizontally Scrollable Category Filter Chips sitting directly inside the warm fade */}
        <section aria-label="Filter by category" className="mt-1">
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto px-5 pb-1 sm:px-6 md:px-7">
            <button
              type="button"
              onClick={() => setSelectedCategoryId("all")}
              aria-pressed={selectedCategoryId === "all"}
              className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition-all duration-150 active:scale-95 sm:text-sm ${
                selectedCategoryId === "all"
                  ? "bg-accent text-accent-foreground shadow-sm"
                  : "bg-black/25 text-white/90 backdrop-blur-md hover:bg-black/40 hover:text-white"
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
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs transition-all duration-150 active:scale-95 sm:text-sm ${
                    isActive
                      ? "bg-accent font-semibold text-accent-foreground shadow-sm"
                      : "bg-black/25 font-normal text-white/90 backdrop-blur-md hover:bg-black/40 hover:text-white"
                  }`}
                >
                  <span>{category.name}</span>
                  <span aria-hidden="true" className="text-[13px] leading-none">
                    {category.emoji}
                  </span>
                </button>
              );
            })}

            {hasUncategorizedWishes && (
              <button
                type="button"
                onClick={() => setSelectedCategoryId(UNCATEGORIZED_FILTER_ID)}
                aria-pressed={selectedCategoryId === UNCATEGORIZED_FILTER_ID}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs transition-all duration-150 active:scale-95 sm:text-sm ${
                  selectedCategoryId === UNCATEGORIZED_FILTER_ID
                    ? "bg-accent font-semibold text-accent-foreground shadow-sm"
                    : "bg-black/25 font-normal text-white/90 backdrop-blur-md hover:bg-black/40 hover:text-white"
                }`}
              >
                Uncategorized
              </button>
            )}

            <Link
              href="/settings#categories"
              title="Manage categories"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-black/20 px-3 py-1.5 text-xs font-medium text-white/75 backdrop-blur-md transition-all duration-150 hover:bg-black/35 hover:text-white active:scale-95"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Manage</span>
            </Link>
          </div>
        </section>
      </div>

      {/* Main Content Area */}
      <div className="space-y-4 px-4 pt-1 sm:px-6 md:px-7">
        {/* Error banner (server load error) */}
        {loadError && (
          <div
            role="alert"
            className="rounded-2xl bg-red-500/10 px-4 py-3 text-sm text-red-200 ring-1 ring-red-500/30"
          >
            {loadError}
          </div>
        )}

        {/* Single Compact Utility Row: Status Switch + Inline Budget + Search/Sort Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-3">
            {/* Compact Status Pill Switch ("Wanted" vs "Got it") */}
            <div
              role="tablist"
              aria-label="Wish status filter"
              className="inline-flex items-center rounded-full bg-card p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeStatus === "wanted"}
                onClick={() => setActiveStatus("wanted")}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all duration-150 active:scale-[0.98] ${
                  activeStatus === "wanted"
                    ? "bg-white text-background shadow-sm"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <span>Wanted</span>
                <span
                  className={`tabular-nums ${
                    activeStatus === "wanted"
                      ? "text-background/70"
                      : "text-zinc-500"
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
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all duration-150 active:scale-[0.98] ${
                  activeStatus === "got"
                    ? "bg-white text-background shadow-sm"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <span>Got it</span>
                <span
                  className={`tabular-nums ${
                    activeStatus === "got"
                      ? "text-background/70"
                      : "text-zinc-500"
                  }`}
                >
                  {gotCount}
                </span>
              </button>
            </div>

            {/* Quiet Inline Budget Stat (no bordered box or icon tile) */}
            {visibleWishes.length > 0 && (
              <p
                className="text-xs text-zinc-400"
                title={
                  unpricedCount > 0
                    ? `${unpricedCount} ${unpricedCount === 1 ? "wish has" : "wishes have"} no price set`
                    : undefined
                }
              >
                <span className="font-semibold tabular-nums text-white">
                  {formatTotalBudget(totalAmount, currency)}
                </span>
                <span className="mx-1.5 text-zinc-600">·</span>
                <span>
                  {visibleWishes.length} {wishWord}
                </span>
              </p>
            )}
          </div>

          {/* Right: Compact Search Toggle + Borderless Sort Select */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleSearch}
              aria-label="Search wishes"
              aria-expanded={isSearchOpen || Boolean(searchQuery)}
              className={`flex h-8 w-8 items-center justify-center rounded-full transition-all duration-150 active:scale-95 ${
                isSearchOpen || searchQuery
                  ? "bg-white text-background"
                  : "bg-card text-zinc-400 hover:bg-card-hover hover:text-white"
              }`}
            >
              <Search className="h-3.5 w-3.5" />
            </button>

            <div className="relative">
              <ArrowUpDown className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Sort wishes"
                className="h-8 appearance-none rounded-full bg-card pl-8 pr-4 text-xs font-medium text-zinc-200 transition hover:bg-card-hover hover:text-white focus:outline-none focus:ring-2 focus:ring-accent"
              >
                <option value="priority" className="bg-card text-white">
                  Priority
                </option>
                <option value="price_asc" className="bg-card text-white">
                  Price: Low to High
                </option>
                <option value="price_desc" className="bg-card text-white">
                  Price: High to Low
                </option>
                <option value="newest" className="bg-card text-white">
                  Newest
                </option>
              </select>
            </div>
          </div>
        </div>

        {/* Expandable Borderless Search Input */}
        {(isSearchOpen || searchQuery) && (
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search wishes by name, note, or category..."
              aria-label="Search wishes"
              className="w-full rounded-2xl bg-card py-2.5 pl-10 pr-9 text-sm text-white placeholder:text-zinc-500 transition focus:bg-[#222227] focus:outline-none focus:ring-2 focus:ring-accent/70"
            />
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setIsSearchOpen(false);
              }}
              aria-label="Close search"
              className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-zinc-400 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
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
                  activeStatus === "wanted"
                    ? "Wanted wishes"
                    : "Fulfilled wishes"
                }
                className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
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
          <section className="flex flex-col items-center justify-center rounded-2xl bg-card px-6 py-12 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white/[0.06] text-zinc-300">
              <Search className="h-5 w-5" />
            </div>
            <h2 className="mt-4 font-display text-2xl text-white">
              No matching wishes
            </h2>
            <p className="mt-1.5 max-w-sm text-sm text-zinc-400">
              Nothing in your{" "}
              {activeStatus === "got" ? "fulfilled " : ""}list matches this
              filter.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-background transition-all duration-150 hover:bg-zinc-200 active:scale-[0.98]"
            >
              Clear filters
            </button>
          </section>
        ) : activeStatus === "got" ? (
          // Empty state: no fulfilled wishes yet
          <section className="flex flex-col items-center justify-center rounded-2xl bg-card px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h2 className="mt-4 font-display text-2xl text-white sm:text-3xl">
              No fulfilled wishes yet
            </h2>
            <p className="mt-1.5 max-w-sm text-sm text-zinc-400">
              Mark any wish as &quot;Got it&quot; from its menu and it will
              appear here.
            </p>
            <button
              type="button"
              onClick={() => setActiveStatus("wanted")}
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground transition-all duration-150 hover:bg-accent-hover active:scale-[0.98]"
            >
              Back to Wanted
            </button>
          </section>
        ) : (
          // Empty state: brand-new user with zero wanted wishes
          <section className="flex flex-col items-center justify-center rounded-2xl bg-card px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/[0.06] text-zinc-200">
              <Gift className="h-6 w-6" />
            </div>
            <h2 className="mt-4 font-display text-2xl text-white sm:text-3xl">
              Your wishlist is empty
            </h2>
            <p className="mt-1.5 max-w-sm text-sm text-zinc-400">
              Save gift ideas, gadgets, books, or dream purchases with photos
              and prices.
            </p>
            <Link
              href="/add"
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground transition-all duration-150 hover:bg-accent-hover active:scale-[0.98]"
            >
              <Plus className="h-4 w-4" strokeWidth={2.5} />
              <span>Add your first wish</span>
            </Link>
          </section>
        )}
      </div>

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
