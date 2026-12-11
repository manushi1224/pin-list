"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  generateShareSlug,
  shareSettingsSchema,
  type ShareSettingsInput,
} from "@/lib/validations/share";
import type { Share } from "@/types/database";

interface ShareActionResult {
  error: string | null;
  share?: Share | null;
}

/**
 * Creates a new public share link (with a random short slug) OR updates the
 * user's existing share link settings (categories, hide_prices, allow_comments).
 */
export async function saveShareSettings(
  input: ShareSettingsInput
): Promise<ShareActionResult> {
  const parsed = shareSettingsSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message;
    return { error: firstIssue || "Invalid share settings." };
  }

  const supabase = createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "Please log in again to manage your share link." };
  }

  // Deduplicate category IDs and verify they belong to the current user
  const uniqueCategoryIds = Array.from(new Set(parsed.data.categoryIds));
  if (uniqueCategoryIds.length > 0) {
    const { data: ownedCategories, error: catError } = await supabase
      .from("categories")
      .select("id")
      .eq("user_id", user.id)
      .in("id", uniqueCategoryIds);

    if (catError) {
      return { error: "Could not verify selected categories. Please try again." };
    }

    const ownedIds = new Set((ownedCategories ?? []).map((c) => c.id));
    if (uniqueCategoryIds.some((id) => !ownedIds.has(id))) {
      return { error: "One or more selected categories are invalid." };
    }
  }

  // Check if the user already has an active share link
  const { data: existingShare, error: fetchError } = await supabase
    .from("shares")
    .select(
      "id, user_id, slug, hide_prices, allow_comments, category_ids, created_at"
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<Share>();

  if (fetchError) {
    return { error: "Could not load your current share settings." };
  }

  // Update existing share
  if (existingShare) {
    const { data: updatedShare, error: updateError } = await supabase
      .from("shares")
      .update({
        category_ids: uniqueCategoryIds,
        hide_prices: parsed.data.hidePrices,
        allow_comments: parsed.data.allowComments,
      })
      .eq("id", existingShare.id)
      .eq("user_id", user.id)
      .select(
        "id, user_id, slug, hide_prices, allow_comments, category_ids, created_at"
      )
      .single<Share>();

    if (updateError || !updatedShare) {
      return { error: "Could not save share settings. Please try again." };
    }

    revalidatePath("/share");
    revalidatePath(`/w/${updatedShare.slug}`);
    return { error: null, share: updatedShare };
  }

  // Create a brand-new share with a random short slug (retry on rare collision)
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const slug = generateShareSlug(8);
    const { data: createdShare, error: insertError } = await supabase
      .from("shares")
      .insert({
        user_id: user.id,
        slug,
        category_ids: uniqueCategoryIds,
        hide_prices: parsed.data.hidePrices,
        allow_comments: parsed.data.allowComments,
      })
      .select(
        "id, user_id, slug, hide_prices, allow_comments, category_ids, created_at"
      )
      .single<Share>();

    if (!insertError && createdShare) {
      revalidatePath("/share");
      revalidatePath(`/w/${createdShare.slug}`);
      return { error: null, share: createdShare };
    }

    // Postgres unique violation code (slug collision) -> try another random slug
    if (insertError?.code !== "23505") {
      return { error: "Could not generate share link. Please try again." };
    }
  }

  return { error: "Could not generate a unique link. Please try again." };
}

/**
 * Generates a brand-new random short slug for the user's active share link.
 * The old link immediately stops working, while settings and comments stay intact.
 */
export async function regenerateShareLink(): Promise<ShareActionResult> {
  const supabase = createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "Please log in again to regenerate your share link." };
  }

  const { data: existingShare, error: fetchError } = await supabase
    .from("shares")
    .select(
      "id, user_id, slug, hide_prices, allow_comments, category_ids, created_at"
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<Share>();

  if (fetchError || !existingShare) {
    return { error: "No active share link found to regenerate." };
  }

  const oldSlug = existingShare.slug;

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const newSlug = generateShareSlug(8);
    const { data: updatedShare, error: updateError } = await supabase
      .from("shares")
      .update({ slug: newSlug })
      .eq("id", existingShare.id)
      .eq("user_id", user.id)
      .select(
        "id, user_id, slug, hide_prices, allow_comments, category_ids, created_at"
      )
      .single<Share>();

    if (!updateError && updatedShare) {
      revalidatePath("/share");
      revalidatePath(`/w/${oldSlug}`);
      revalidatePath(`/w/${updatedShare.slug}`);
      return { error: null, share: updatedShare };
    }

    if (updateError?.code !== "23505") {
      return { error: "Could not regenerate share link. Please try again." };
    }
  }

  return { error: "Could not generate a unique link. Please try again." };
}

/**
 * Disables sharing by deleting the user's share record.
 * The public URL immediately returns 404.
 */
export async function disableShareLink(): Promise<ShareActionResult> {
  const supabase = createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "Please log in again to disable your share link." };
  }

  const { data: deletedShares, error: deleteError } = await supabase
    .from("shares")
    .delete()
    .eq("user_id", user.id)
    .select("slug");

  if (deleteError) {
    return { error: "Could not disable share link. Please try again." };
  }

  revalidatePath("/share");
  revalidatePath("/list");
  for (const row of deletedShares ?? []) {
    if (row.slug) {
      revalidatePath(`/w/${row.slug}`);
    }
  }

  return { error: null, share: null };
}
