"use client";

import { useState } from "react";
import { Heart, PlusCircle, Share2 } from "lucide-react";
import { PRIORITY_CONFIG, formatPrice, getPillTextColor } from "@/lib/wishes";
import type { WishPriority } from "@/types/database";
import ProductArt, { type ProductArtId } from "./ProductArt";

interface DemoCategory {
  id: string;
  name: string;
  color: string;
}

interface DemoWish {
  id: string;
  name: string;
  description: string;
  price: number;
  categoryId: string;
  priority: WishPriority;
  art: ProductArtId;
}

const DEMO_CATEGORIES: DemoCategory[] = [
  { id: "home", name: "Home", color: "#4ADE80" },
  { id: "electronics", name: "Electronics", color: "#38BDF8" },
  { id: "books", name: "Books", color: "#60A5FA" },
  { id: "food", name: "Coffee & tea", color: "#FB923C" },
];

const DEMO_WISHES: DemoWish[] = [
  {
    id: "w1",
    name: "Warm dimmable desk lamp",
    description: "Matte terracotta shade with touch dimmer",
    price: 2499,
    categoryId: "home",
    priority: "need_it_badly",
    art: "lamp",
  },
  {
    id: "w2",
    name: "Wireless noise-canceling headphones",
    description: "Over-ear matte black for flights and focus",
    price: 8990,
    categoryId: "electronics",
    priority: "want_so_bad",
    art: "headphones",
  },
  {
    id: "w3",
    name: "Hand burr coffee grinder",
    description: "Stainless steel burrs for pour-over",
    price: 3650,
    categoryId: "food",
    priority: "would_be_nice",
    art: "grinder",
  },
  {
    id: "w4",
    name: "Hardcover design systems monograph",
    description: "Collector clothbound edition for the desk",
    price: 1299,
    categoryId: "books",
    priority: "just_a_wish",
    art: "book",
  },
];

export default function HeroWishlistPreview() {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  const visibleWishes =
    selectedCategory === "all"
      ? DEMO_WISHES
      : DEMO_WISHES.filter((w) => w.categoryId === selectedCategory);

  const totalBudget = visibleWishes.reduce((sum, item) => sum + item.price, 0);

  return (
    <div
      className="relative mx-auto w-full max-w-[440px] overflow-hidden rounded-[2rem] bg-background shadow-[0_32px_80px_-20px_rgba(0,0,0,0.85)] ring-1 ring-white/[0.08]"
      aria-label="Interactive WishNest wishlist preview"
    >
      {/* Signature terracotta vertical fade header matching /list */}
      <div
        className="px-5 pt-6 pb-4"
        style={{
          background:
            "linear-gradient(180deg, #C83E1B 0%, rgba(168, 52, 22, 0.45) 58%, #0E0E10 100%)",
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="font-display text-[1.75rem] leading-none text-white">
            My wishlist
          </div>
          <div className="flex items-center gap-2.5">
            <div className="text-right leading-tight">
              <div className="text-[11px] text-white/75">Hello,</div>
              <div className="text-xs font-medium text-white">Ananya</div>
            </div>
            <div
              aria-hidden="true"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-xs font-semibold text-white ring-1 ring-white/25"
            >
              A
            </div>
          </div>
        </div>

        {/* Interactive frosted category pills */}
        <div
          role="group"
          aria-label="Filter sample wishes by category"
          className="no-scrollbar mt-4 flex items-center gap-2 overflow-x-auto pb-1"
        >
          <button
            type="button"
            onClick={() => setSelectedCategory("all")}
            aria-pressed={selectedCategory === "all"}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors duration-150 active:scale-[0.98] ${
              selectedCategory === "all"
                ? "bg-accent text-accent-foreground"
                : "bg-black/25 text-white/90 hover:bg-black/40"
            }`}
          >
            All
          </button>
          {DEMO_CATEGORIES.map((category) => {
            const isActive = selectedCategory === category.id;
            return (
              <button
                key={category.id}
                type="button"
                onClick={() => setSelectedCategory(category.id)}
                aria-pressed={isActive}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors duration-150 active:scale-[0.98] ${
                  isActive
                    ? "bg-accent font-semibold text-accent-foreground"
                    : "bg-black/25 text-white/90 hover:bg-black/40"
                }`}
              >
                {category.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Inline budget summary row */}
      <div className="flex items-center justify-between px-5 pb-3 text-xs text-zinc-400">
        <span>
          {visibleWishes.length}{" "}
          {visibleWishes.length === 1 ? "wish" : "wishes"}
        </span>
        <span className="font-medium tabular-nums text-zinc-200">
          {formatPrice(totalBudget, "INR")} total
        </span>
      </div>

      {/* Borderless #1C1C1F wish rows */}
      <div className="space-y-2.5 px-4 pb-5" aria-live="polite">
        {visibleWishes.map((wish) => {
          const category = DEMO_CATEGORIES.find((c) => c.id === wish.categoryId);
          const priority = PRIORITY_CONFIG[wish.priority];

          return (
            <div
              key={wish.id}
              className="group flex items-center gap-3 rounded-2xl bg-card p-2.5 transition-transform duration-200 hover:-translate-y-0.5 hover:bg-[#232328] motion-reduce:transform-none motion-reduce:transition-none"
            >
              <div className="h-[68px] w-[68px] shrink-0 overflow-hidden rounded-xl bg-zinc-900">
                <ProductArt
                  id={wish.art}
                  className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transform-none motion-reduce:transition-none"
                />
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  {category && (
                    <span
                      style={{
                        backgroundColor: category.color,
                        color: getPillTextColor(category.color),
                      }}
                      className="inline-flex max-w-full items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-tight"
                    >
                      <span className="truncate">{category.name}</span>
                    </span>
                  )}
                  <span className="shrink-0 text-sm font-medium tabular-nums text-white">
                    {formatPrice(wish.price, "INR")}
                  </span>
                </div>

                <div className="truncate text-sm font-medium leading-snug text-white">
                  {wish.name}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs text-zinc-400">
                    {wish.description}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] text-zinc-400">
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: priority.color }}
                    />
                    <span className="hidden sm:inline">{priority.label}</span>
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Floating bottom tab bar echoing the mobile app shell */}
      <div className="px-4 pb-4">
        <div
          aria-hidden="true"
          className="flex items-center justify-between rounded-full bg-[#161619] p-1.5"
        >
          <span className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-white px-3 py-2 text-xs font-semibold text-background">
            <Heart className="h-3.5 w-3.5" strokeWidth={2.2} />
            <span>My List</span>
          </span>
          <span className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium text-zinc-400">
            <PlusCircle className="h-3.5 w-3.5" strokeWidth={2} />
            <span>Add</span>
          </span>
          <span className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium text-zinc-400">
            <Share2 className="h-3.5 w-3.5" strokeWidth={2} />
            <span>Share</span>
          </span>
        </div>
      </div>
    </div>
  );
}
