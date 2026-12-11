import { randomBytes } from "crypto";
import { z } from "zod";

export const COMMENT_NAME_MAX_LENGTH = 60;
export const COMMENT_BODY_MAX_LENGTH = 500;

/**
 * Validates settings saved from the /share page.
 * Note: An empty categoryIds array ([]) means "share ALL categories".
 */
export const shareSettingsSchema = z.object({
  categoryIds: z.array(z.string().uuid("Invalid category ID.")).max(100),
  hidePrices: z.boolean(),
  allowComments: z.boolean(),
});

export type ShareSettingsInput = z.infer<typeof shareSettingsSchema>;

/**
 * Validates a public visitor's comment submitted on /w/[slug].
 */
export const publicCommentSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(3, "Invalid share link.")
    .max(40, "Invalid share link.")
    .regex(/^[a-zA-Z0-9_-]+$/, "Invalid share link."),
  wishId: z.string().uuid("Invalid wish ID."),
  authorName: z
    .string()
    .trim()
    .min(1, "Please enter your name.")
    .max(
      COMMENT_NAME_MAX_LENGTH,
      `Name must be ${COMMENT_NAME_MAX_LENGTH} characters or less.`
    ),
  body: z
    .string()
    .trim()
    .min(1, "Please write a short message.")
    .max(
      COMMENT_BODY_MAX_LENGTH,
      `Message must be ${COMMENT_BODY_MAX_LENGTH} characters or less.`
    ),
  // Hidden honeypot field: real humans leave this blank, bots often fill it in
  website: z.string().max(200).optional().default(""),
});

export type PublicCommentInput = z.infer<typeof publicCommentSchema>;

// Excludes easily confused characters (0, o, 1, l, i) for clean short links
const SLUG_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

/**
 * Generates a cryptographically random short slug (e.g. "k7m2p9x4").
 */
export function generateShareSlug(length = 8): string {
  const bytes = randomBytes(length);
  let slug = "";
  for (let i = 0; i < length; i += 1) {
    slug += SLUG_ALPHABET[bytes[i] % SLUG_ALPHABET.length];
  }
  return slug;
}

/**
 * Formats an ISO timestamp into a friendly short label for comments.
 */
export function formatCommentTime(isoDate: string): string {
  const date = new Date(isoDate);
  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);

  if (Number.isNaN(diffSeconds) || diffSeconds < 60) {
    return "Just now";
  }
  if (diffSeconds < 3600) {
    return `${Math.floor(diffSeconds / 60)}m ago`;
  }
  if (diffSeconds < 86400) {
    return `${Math.floor(diffSeconds / 3600)}h ago`;
  }
  if (diffSeconds < 7 * 86400) {
    return `${Math.floor(diffSeconds / 86400)}d ago`;
  }

  return new Intl.DateTimeFormat("en-IN", {
    month: "short",
    day: "numeric",
  }).format(date);
}
