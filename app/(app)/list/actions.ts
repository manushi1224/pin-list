"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  WISH_IMAGES_BUCKET,
  extractWishImageStoragePath,
} from "@/lib/storage";
import { WISH_PRIORITIES, isValidUuid } from "@/lib/validations/wish";
import type { WishPriority, WishStatus } from "@/types/database";

interface ActionResult {
  error: string | null;
}

/**
 * Updates a wish's status between "wanted" and "got".
 * Supabase RLS also guarantees users can only modify their own wishes.
 */
export async function toggleWishStatus(
  wishId: string,
  nextStatus: WishStatus
): Promise<ActionResult> {
  const supabase = createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "Please log in again to update this wish." };
  }

  const { error } = await supabase
    .from("wishes")
    .update({ status: nextStatus })
    .eq("id", wishId)
    .eq("user_id", user.id);

  if (error) {
    return { error: "Could not update wish status. Please try again." };
  }

  revalidatePath("/list");
  return { error: null };
}

/**
 * Permanently deletes a wish belonging to the current user, and removes its
 * uploaded photo from Supabase Storage (if it lives in the "wish-images" bucket).
 */
export async function deleteWish(wishId: string): Promise<ActionResult> {
  const supabase = createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "Please log in again to delete this wish." };
  }

  // Delete the row and return its image_url in one round-trip
  const { data: deletedWish, error } = await supabase
    .from("wishes")
    .delete()
    .eq("id", wishId)
    .eq("user_id", user.id)
    .select("image_url")
    .maybeSingle<{ image_url: string | null }>();

  if (error) {
    return { error: "Could not delete this wish. Please try again." };
  }

  // If the deleted wish had a photo uploaded to our Storage bucket, delete it too
  const oldStoragePath = extractWishImageStoragePath(
    deletedWish?.image_url,
    user.id
  );
  if (oldStoragePath) {
    await supabase.storage
      .from(WISH_IMAGES_BUCKET)
      .remove([oldStoragePath])
      .catch(() => {
        // Best-effort cleanup so a storage error doesn't block deleting the wish
      });
  }

  revalidatePath("/list");
  return { error: null };
}

/**
 * Saves the custom drag-and-drop order (0, 1, 2...) for wishes within the same priority.
 * Requires the "position" column migration in supabase/migrations/20261211_add_wish_position.sql.
 */
export async function reorderWishes(
  priority: WishPriority,
  orderedWishIds: string[]
): Promise<ActionResult> {
  if (!WISH_PRIORITIES.includes(priority)) {
    return { error: "Invalid priority level." };
  }

  if (
    !Array.isArray(orderedWishIds) ||
    orderedWishIds.length === 0 ||
    orderedWishIds.length > 500 ||
    orderedWishIds.some((id) => !isValidUuid(id))
  ) {
    return { error: "Invalid wish order." };
  }

  const supabase = createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "Please log in again to reorder your wishes." };
  }

  // Update each wish's position in parallel, scoped to this user and priority
  const results = await Promise.all(
    orderedWishIds.map((wishId, index) =>
      supabase
        .from("wishes")
        .update({ position: index })
        .eq("id", wishId)
        .eq("user_id", user.id)
        .eq("priority", priority)
    )
  );

  const firstError = results.find((res) => res.error)?.error;
  if (firstError) {
    if (firstError.code === "42703") {
      return {
        error:
          "Please run the position migration SQL in Supabase before reordering wishes.",
      };
    }
    return { error: "Could not save the new order. Please try again." };
  }

  revalidatePath("/list");
  return { error: null };
}

/**
 * Deletes a friend's comment left on one of the current user's shared wishes.
 * Supabase RLS ("Share owners can delete comments on their shares") also enforces ownership.
 */
export async function deleteWishComment(
  commentId: string
): Promise<ActionResult> {
  if (!isValidUuid(commentId)) {
    return { error: "Invalid comment ID." };
  }

  const supabase = createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "Please log in again to delete this comment." };
  }

  const { error } = await supabase
    .from("comments")
    .delete()
    .eq("id", commentId);

  if (error) {
    return { error: "Could not delete this comment. Please try again." };
  }

  revalidatePath("/list");
  return { error: null };
}
