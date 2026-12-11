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

// Curated emoji choices for custom categories
export const CATEGORY_EMOJIS = [
  "🏠",
  "💻",
  "📚",
  "👟",
  "🎨",
  "🍜",
  "🎮",
  "✈️",
  "🎧",
  "👗",
  "🪴",
  "🏋️",
  "📷",
  "💄",
  "🧸",
  "🚗",
  "💍",
  "🎁",
  "🍿",
  "✨",
  "🎸",
  "🐶",
  "🛋️",
  "☕",
] as const;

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
    .min(1, "Please pick an emoji.")
    .max(8, "Please use a single emoji."),

  color: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Please pick a valid color."),
});

export type CategoryFormValues = z.infer<typeof categorySchema>;
