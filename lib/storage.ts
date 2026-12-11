// Shared helpers for the "wish-images" Supabase Storage bucket.
// Safe to import in both Client Components and Server Actions.

export const WISH_IMAGES_BUCKET = "wish-images";

const PUBLIC_BUCKET_SEGMENT = `/storage/v1/object/public/${WISH_IMAGES_BUCKET}/`;

/**
 * Generates a unique storage path scoped to the user's folder:
 * "<user_id>/<unique-id>.jpg"
 */
export function buildWishImagePath(userId: string): string {
  const randomId =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

  return `${userId}/${randomId}.jpg`;
}

/**
 * Extracts the storage object path (e.g. "<user_id>/<file>.jpg") from a
 * Supabase public URL pointing to the "wish-images" bucket.
 *
 * Returns null if:
 * - the URL is empty or invalid
 * - the URL belongs to an external website (e.g. a product image from link preview)
 * - `expectedUserId` is provided and the file is not inside `<expectedUserId>/`
 */
export function extractWishImageStoragePath(
  imageUrl: string | null | undefined,
  expectedUserId?: string
): string | null {
  if (!imageUrl) return null;

  let parsed: URL;
  try {
    parsed = new URL(imageUrl.trim());
  } catch {
    return null;
  }

  // If NEXT_PUBLIC_SUPABASE_URL is configured, verify the host matches our Supabase project
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (supabaseUrl) {
    try {
      const expectedHost = new URL(supabaseUrl).host;
      if (parsed.host !== expectedHost) {
        return null;
      }
    } catch {
      // Ignore malformed env var and fall back to path check
    }
  }

  const segmentIndex = parsed.pathname.indexOf(PUBLIC_BUCKET_SEGMENT);
  if (segmentIndex === -1) {
    return null;
  }

  const rawPath = parsed.pathname.slice(
    segmentIndex + PUBLIC_BUCKET_SEGMENT.length
  );

  let decodedPath: string;
  try {
    decodedPath = decodeURIComponent(rawPath);
  } catch {
    return null;
  }

  if (!decodedPath || decodedPath.includes("..")) {
    return null;
  }

  // Optional ownership check (defense-in-depth alongside Supabase Storage RLS)
  if (expectedUserId && !decodedPath.startsWith(`${expectedUserId}/`)) {
    return null;
  }

  return decodedPath;
}
