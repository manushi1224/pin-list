"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  WISH_IMAGES_BUCKET,
  extractWishImageStoragePath,
} from "@/lib/storage";
import { isValidUuid } from "@/lib/validations/wish";
import {
  categorySchema,
  profileSettingsSchema,
  type CategoryFormValues,
  type ProfileSettingsValues,
} from "@/lib/validations/settings";
import type { Category } from "@/types/database";

interface ProfileActionResult {
  error: string | null;
}

interface CategoryActionResult {
  error: string | null;
  category?: Category;
}

interface DeleteCategoryResult {
  error: string | null;
  movedWishesCount?: number;
}

/**
 * Updates the current user's display name, avatar URL, and default currency.
 * Also cleans up an old uploaded avatar from Supabase Storage if replaced/removed.
 */
export async function updateProfileSettings(
  rawValues: ProfileSettingsValues
): Promise<ProfileActionResult> {
  const parsed = profileSettingsSchema.safeParse(rawValues);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Please check your profile details and try again.",
    };
  }

  const supabase = createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "Please log in again to update your settings." };
  }

  // Read existing avatar_url so we can delete replaced Storage uploads
  const { data: existingProfile } = await supabase
    .from("profiles")
    .select("avatar_url")
    .eq("id", user.id)
    .maybeSingle<{ avatar_url: string | null }>();

  const nextAvatarUrl = parsed.data.avatar_url || null;

  const { error } = await supabase.from("profiles").upsert(
    {
      id: user.id,
      name: parsed.data.name,
      avatar_url: nextAvatarUrl,
      currency: parsed.data.currency,
    },
    { onConflict: "id" }
  );

  if (error) {
    return { error: "Could not save your profile right now. Please try again." };
  }

  // Best-effort cleanup of the previous avatar if it lived in our Storage bucket
  const previousAvatarUrl = existingProfile?.avatar_url ?? null;
  if (previousAvatarUrl && previousAvatarUrl !== nextAvatarUrl) {
    const oldPath = extractWishImageStoragePath(previousAvatarUrl, user.id);
    if (oldPath) {
      await supabase.storage
        .from(WISH_IMAGES_BUCKET)
        .remove([oldPath])
        .catch(() => {
          // Ignore storage cleanup failure so profile save still succeeds
        });
    }
  }

  // Revalidate all pages that display profile name, avatar, or default currency
  revalidatePath("/", "layout");
  revalidatePath("/settings");
  revalidatePath("/list");
  revalidatePath("/add");

  return { error: null };
}

/**
 * Creates a new custom category for the current user.
 */
export async function createCategory(
  rawValues: CategoryFormValues
): Promise<CategoryActionResult> {
  const parsed = categorySchema.safeParse(rawValues);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Please check your category details.",
    };
  }

  const supabase = createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "Please log in again to add a category." };
  }

  // Prevent duplicate category names (case-insensitive)
  const { data: existing } = await supabase
    .from("categories")
    .select("id, name")
    .eq("user_id", user.id)
    .returns<Pick<Category, "id" | "name">[]>();

  const normalizedName = parsed.data.name.toLowerCase();
  if (
    existing?.some((cat) => cat.name.trim().toLowerCase() === normalizedName)
  ) {
    return { error: `You already have a "${parsed.data.name}" category.` };
  }

  const { data, error } = await supabase
    .from("categories")
    .insert({
      user_id: user.id,
      name: parsed.data.name,
      emoji: parsed.data.emoji,
      color: parsed.data.color,
    })
    .select("id, user_id, name, emoji, color, created_at")
    .single<Category>();

  if (error || !data) {
    return { error: "Could not create category. Please try again." };
  }

  revalidatePath("/settings");
  revalidatePath("/list");
  revalidatePath("/add");

  return { error: null, category: data };
}

/**
 * Renames or updates the emoji/color of an existing user category.
 */
export async function updateCategory(
  categoryId: string,
  rawValues: CategoryFormValues
): Promise<CategoryActionResult> {
  if (!isValidUuid(categoryId)) {
    return { error: "Invalid category ID." };
  }

  const parsed = categorySchema.safeParse(rawValues);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Please check your category details.",
    };
  }

  const supabase = createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "Please log in again to edit this category." };
  }

  // Check for duplicate names on OTHER categories owned by this user
  const { data: existing } = await supabase
    .from("categories")
    .select("id, name")
    .eq("user_id", user.id)
    .neq("id", categoryId)
    .returns<Pick<Category, "id" | "name">[]>();

  const normalizedName = parsed.data.name.toLowerCase();
  if (
    existing?.some((cat) => cat.name.trim().toLowerCase() === normalizedName)
  ) {
    return { error: `You already have a "${parsed.data.name}" category.` };
  }

  const { data, error } = await supabase
    .from("categories")
    .update({
      name: parsed.data.name,
      emoji: parsed.data.emoji,
      color: parsed.data.color,
    })
    .eq("id", categoryId)
    .eq("user_id", user.id)
    .select("id, user_id, name, emoji, color, created_at")
    .maybeSingle<Category>();

  if (error || !data) {
    return { error: "Could not update this category. Please try again." };
  }

  revalidatePath("/settings");
  revalidatePath("/list");
  revalidatePath("/add");

  return { error: null, category: data };
}

/**
 * Deletes a category and moves all of its wishes to "Uncategorized" (category_id = null).
 */
export async function deleteCategory(
  categoryId: string
): Promise<DeleteCategoryResult> {
  if (!isValidUuid(categoryId)) {
    return { error: "Invalid category ID." };
  }

  const supabase = createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "Please log in again to delete this category." };
  }

  // 1. Explicitly move wishes in this category to Uncategorized (category_id = null)
  const { data: movedWishes, error: moveError } = await supabase
    .from("wishes")
    .update({ category_id: null })
    .eq("user_id", user.id)
    .eq("category_id", categoryId)
    .select("id");

  if (moveError) {
    return {
      error: "Could not reassign wishes from this category. Please try again.",
    };
  }

  // 2. Delete the category itself
  const { error: deleteError } = await supabase
    .from("categories")
    .delete()
    .eq("id", categoryId)
    .eq("user_id", user.id);

  if (deleteError) {
    return { error: "Could not delete this category. Please try again." };
  }

  revalidatePath("/settings");
  revalidatePath("/list");
  revalidatePath("/add");

  return { error: null, movedWishesCount: movedWishes?.length ?? 0 };
}
