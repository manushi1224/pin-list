import type { Category, Wish, WishPriority } from "@/types/database";

// A wish paired with its optional category object for rendering cards
export interface WishWithCategory extends Wish {
  category: Category | null;
}

export type SortOption = "priority" | "price_asc" | "price_desc" | "newest";

export type PriorityIconId = "flame" | "heart" | "smile" | "sparkles" | "rainbow";

export interface PriorityMeta {
  label: string;
  icon: PriorityIconId;
  color: string;
  rank: number; // Lower rank = higher urgency (used for sorting)
}

// Metadata for all 5 priority enum levels
export const PRIORITY_CONFIG: Record<WishPriority, PriorityMeta> = {
  need_it_badly: {
    label: "Need it badly",
    icon: "flame",
    color: "#EF4444",
    rank: 1,
  },
  want_so_bad: {
    label: "Want it so bad",
    icon: "heart",
    color: "#F97316",
    rank: 2,
  },
  would_be_nice: {
    label: "Would be nice",
    icon: "smile",
    color: "#F5C842",
    rank: 3,
  },
  just_a_wish: {
    label: "Just a wish",
    icon: "sparkles",
    color: "#38BDF8",
    rank: 4,
  },
  dream_big: {
    label: "Dream big",
    icon: "rainbow",
    color: "#EC6B8B",
    rank: 5,
  },
};

/**
 * Formats a number as Indian Rupees (e.g. 4999 -> "₹4,999", 125000 -> "₹1,25,000").
 * Supports other ISO currency codes if a wish stores a non-INR currency.
 */
export function formatPrice(
  price: number | null,
  currency: string = "INR"
): string | null {
  if (price === null || price === undefined || Number.isNaN(Number(price))) {
    return null;
  }

  const numericPrice = Number(price);
  const hasDecimals = Math.abs(numericPrice % 1) > 0.001;

  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency || "INR",
      minimumFractionDigits: hasDecimals ? 2 : 0,
      maximumFractionDigits: hasDecimals ? 2 : 0,
    }).format(numericPrice);
  } catch {
    // Fallback if an unknown currency code is stored
    const formatted = new Intl.NumberFormat("en-IN", {
      maximumFractionDigits: hasDecimals ? 2 : 0,
    }).format(numericPrice);
    return `₹${formatted}`;
  }
}

/**
 * Formats a total budget amount (always shows ₹0 when empty).
 */
export function formatTotalBudget(
  total: number,
  currency: string = "INR"
): string {
  return formatPrice(total, currency) ?? "₹0";
}

/**
 * Picks dark or white text for solid category pills so every custom hex color
 * stays high-contrast without needing a washed-out translucent border pill.
 */
export function getPillTextColor(hex: string): string {
  const cleaned = hex.replace("#", "").trim();
  if (cleaned.length !== 6) return "#0E0E10";
  const r = parseInt(cleaned.slice(0, 2), 16);
  const g = parseInt(cleaned.slice(2, 4), 16);
  const b = parseInt(cleaned.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return "#0E0E10";
  const luminance = (r * 299 + g * 587 + b * 114) / 1000;
  return luminance >= 145 ? "#0E0E10" : "#FFFFFF";
}

/**
 * Returns a safe http/https URL so external links can never execute javascript: URLs.
 */
export function getSafeExternalUrl(url: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
