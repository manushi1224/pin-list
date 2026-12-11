"use client";

import { useState } from "react";
import { Check, Link2 } from "lucide-react";
import { PRIORITY_CONFIG, formatPrice, getPillTextColor } from "@/lib/wishes";
import type { WishPriority } from "@/types/database";
import ProductArt, { type ProductArtId } from "./ProductArt";

interface SampleLink {
  id: string;
  chipLabel: string;
  url: string;
  title: string;
  description: string;
  price: number;
  category: string;
  categoryColor: string;
  priority: WishPriority;
  art: ProductArtId;
}

const SAMPLE_LINKS: SampleLink[] = [
  {
    id: "lamp",
    chipLabel: "Desk lamp link",
    url: "https://store.example/lighting/warm-terracotta-desk-lamp",
    title: "Warm dimmable desk lamp",
    description: "Matte terracotta shade with 3-step touch dimmer",
    price: 2499,
    category: "Home",
    categoryColor: "#4ADE80",
    priority: "need_it_badly",
    art: "lamp",
  },
  {
    id: "headphones",
    chipLabel: "Headphones link",
    url: "https://audio.example/products/studio-anc-wireless",
    title: "Wireless noise-canceling headphones",
    description: "40-hour battery, USB-C fast charge, matte black",
    price: 8990,
    category: "Electronics",
    categoryColor: "#38BDF8",
    priority: "want_so_bad",
    art: "headphones",
  },
  {
    id: "grinder",
    chipLabel: "Coffee grinder link",
    url: "https://roast.example/gear/steel-burr-hand-grinder",
    title: "Hand burr coffee grinder",
    description: "CNC stainless steel burrs with 36 grind clicks",
    price: 3650,
    category: "Coffee & tea",
    categoryColor: "#FB923C",
    priority: "would_be_nice",
    art: "grinder",
  },
];

export default function LinkAutofillPreview() {
  const [activeId, setActiveId] = useState<string>(SAMPLE_LINKS[0].id);

  const selected =
    SAMPLE_LINKS.find((item) => item.id === activeId) ?? SAMPLE_LINKS[0];
  const priority = PRIORITY_CONFIG[selected.priority];

  return (
    <div className="space-y-4">
      {/* Sample link switcher pills */}
      <div
        role="group"
        aria-label="Try sample product links"
        className="flex flex-wrap items-center gap-2"
      >
        {SAMPLE_LINKS.map((item) => {
          const isActive = item.id === selected.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveId(item.id)}
              aria-pressed={isActive}
              className={`min-h-[44px] rounded-full px-4 py-2 text-xs font-medium transition-colors duration-150 active:scale-[0.98] ${
                isActive
                  ? "bg-white font-semibold text-background"
                  : "bg-card text-zinc-300 hover:bg-[#26262B] hover:text-white"
              }`}
            >
              {item.chipLabel}
            </button>
          );
        })}
      </div>

      {/* Borderless /add form surface */}
      <div
        className="rounded-3xl bg-card p-5 sm:p-6"
        aria-live="polite"
      >
        {/* Pasted URL bar */}
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-background px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link2
              aria-hidden="true"
              className="h-4 w-4 shrink-0 text-accent"
            />
            <span className="truncate font-mono text-xs text-zinc-300">
              {selected.url}
            </span>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-400/15 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
            <Check aria-hidden="true" className="h-3 w-3" />
            <span>Filled</span>
          </span>
        </div>

        {/* Auto-filled product preview */}
        <div className="mt-4 flex items-center gap-4 rounded-2xl bg-background p-3.5">
          <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-zinc-900">
            <ProductArt id={selected.art} />
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span
                style={{
                  backgroundColor: selected.categoryColor,
                  color: getPillTextColor(selected.categoryColor),
                }}
                className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
              >
                {selected.category}
              </span>
              <span className="text-base font-medium tabular-nums text-white">
                {formatPrice(selected.price, "INR")}
              </span>
            </div>
            <div className="truncate text-sm font-medium text-white">
              {selected.title}
            </div>
            <div className="truncate text-xs text-zinc-400">
              {selected.description}
            </div>
          </div>
        </div>

        {/* Priority & field summary row */}
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-background px-4 py-3">
            <div className="text-[11px] text-zinc-400">Priority</div>
            <div className="mt-1 flex items-center gap-2 text-xs font-medium text-white">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: priority.color }}
              />
              <span>{priority.label}</span>
            </div>
          </div>
          <div className="rounded-2xl bg-background px-4 py-3">
            <div className="text-[11px] text-zinc-400">Photo</div>
            <div className="mt-1 text-xs font-medium text-white">
              Auto-fetched · compressed
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
