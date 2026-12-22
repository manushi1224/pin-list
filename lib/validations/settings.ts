import { z } from "zod";

// The 4 default currency options supported in Settings (INR is the default)
export const SETTINGS_CURRENCIES = [
  { code: "INR", symbol: "₹", name: "Indian Rupee" },
  { code: "USD", symbol: "$", name: "US Dollar" },
  { code: "EUR", symbol: "€", name: "Euro" },
  { code: "GBP", symbol: "£", name: "British Pound" },
] as const;

export type SettingsCurrencyCode = (typeof SETTINGS_CURRENCIES)[number]["code"];

const SETTINGS_CURRENCY_CODES = ["INR", "USD", "EUR", "GBP"] as const;

// Curated Lucide icon choices for custom categories (stored in categories.emoji column)
export const CATEGORY_ICON_OPTIONS = [
  { id: "home", label: "Home" },
  { id: "laptop", label: "Electronics" },
  { id: "book-open", label: "Books" },
  { id: "footprints", label: "Shoes" },
  { id: "palette", label: "Creativity" },
  { id: "utensils", label: "Food" },
  { id: "gamepad-2", label: "Gaming" },
  { id: "plane", label: "Travel" },
  { id: "headphones", label: "Audio" },
  { id: "shirt", label: "Fashion" },
  { id: "flower-2", label: "Plants" },
  { id: "dumbbell", label: "Fitness" },
  { id: "camera", label: "Photography" },
  { id: "sparkles", label: "Beauty & magic" },
  { id: "gift", label: "Gifts" },
  { id: "car", label: "Auto" },
  { id: "gem", label: "Jewelry" },
  { id: "popcorn", label: "Movies" },
  { id: "music", label: "Music" },
  { id: "paw-print", label: "Pets" },
  { id: "armchair", label: "Furniture" },
  { id: "coffee", label: "Coffee" },
  { id: "shopping-bag", label: "Shopping" },
  { id: "watch", label: "Accessories" },
] as const;

export type CategoryIconId = (typeof CATEGORY_ICON_OPTIONS)[number]["id"];

export const DEFAULT_CATEGORY_ICON: CategoryIconId = "sparkles";

const VALID_CATEGORY_ICON_IDS = new Set<string>(
  CATEGORY_ICON_OPTIONS.map((option) => option.id)
);

// Maps legacy emoji values stored in existing Supabase rows to crisp Lucide icon IDs
const LEGACY_EMOJI_TO_ICON: Record<string, CategoryIconId> = {
  "🏠": "home",
  "💻": "laptop",
  "📚": "book-open",
  "👟": "footprints",
  "🎨": "palette",
  "🍜": "utensils",
  "🎮": "gamepad-2",
  "✈️": "plane",
  "✈": "plane",
  "🎧": "headphones",
  "👗": "shirt",
  "🪴": "flower-2",
  "🏋️": "dumbbell",
  "🏋": "dumbbell",
  "📷": "camera",
  "💄": "sparkles",
  "🧸": "gift",
  "🚗": "car",
  "💍": "gem",
  "🎁": "gift",
  "🍿": "popcorn",
  "✨": "sparkles",
  "🎸": "music",
  "🐶": "paw-print",
  "🛋️": "armchair",
  "🛋": "armchair",
  "☕": "coffee",
};

/**
 * Resolves either a stored Lucide icon ID or a legacy emoji string into a valid CategoryIconId.
 */
export function normalizeCategoryIcon(
  raw: string | null | undefined
): CategoryIconId {
  if (!raw) return DEFAULT_CATEGORY_ICON;
  const trimmed = raw.trim();
  if (VALID_CATEGORY_ICON_IDS.has(trimmed)) {
    return trimmed as CategoryIconId;
  }
  const withoutVariation = trimmed.replace(/\uFE0F/g, "");
  return (
    LEGACY_EMOJI_TO_ICON[trimmed] ??
    LEGACY_EMOJI_TO_ICON[withoutVariation] ??
    DEFAULT_CATEGORY_ICON
  );
}

// Vibrant, dark-theme-friendly pill colors
export const CATEGORY_COLORS = [
  "#F97316", // Orange
  "#3B82F6", // Blue
  "#10B981", // Emerald
  "#EC4899", // Pink
  "#A855F7", // Purple
  "#F59E0B", // Amber
  "#EF4444", // Red
  "#14B8A6", // Teal
  "#6366F1", // Indigo
  "#84CC16", // Lime
  "#F43F5E", // Rose
  "#38BDF8", // Sky
] as const;

/**
 * Validates profile name, optional avatar URL, and default currency.
 */
export const profileSettingsSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Please enter a display name.")
    .max(60, "Display name must be 60 characters or less."),

  avatar_url: z
    .string()
    .trim()
    .max(2048, "Avatar URL is too long.")
    .refine(
      (value) => {
        if (!value) return true;
        try {
          const parsed = new URL(value);
          return parsed.protocol === "http:" || parsed.protocol === "https:";
        } catch {
          return false;
        }
      },
      { message: "Please provide a valid avatar image URL." }
    ),

  currency: z.enum(SETTINGS_CURRENCY_CODES, {
    message: "Please choose INR, USD, EUR, or GBP.",
  }),
});

export type ProfileSettingsValues = z.infer<typeof profileSettingsSchema>;

/**
 * Validates adding or renaming a custom category.
 */
export const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Please enter a category name.")
    .max(40, "Category name must be 40 characters or less."),

  emoji: z
    .string()
    .trim()
    .min(1, "Please pick an icon.")
    .max(32, "Please choose a valid icon."),

  color: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Please pick a valid color."),
});

export type CategoryFormValues = z.infer<typeof categorySchema>;
