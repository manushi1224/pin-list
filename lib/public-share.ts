import { createClient } from "@/lib/supabase/server";
import { PRIORITY_CONFIG, type WishWithCategory } from "@/lib/wishes";
import type { Category, Comment, Share, Wish } from "@/types/database";

export interface PublicOwnerProfile {
  name: string;
  avatar_url: string | null;
}

export interface PublicShareData {
  share: Share;
  owner: PublicOwnerProfile;
  categories: Category[];
  wishes: WishWithCategory[];
  commentsByWishId: Record<string, Comment[]>;
}

/**
 * Loads a public shared wishlist by its short slug (no login required).
 * Returns null if the slug does not exist or has been disabled.
 */
export async function getPublicShareBySlug(
  slug: string
): Promise<PublicShareData | null> {
  const cleanSlug = slug.trim();
  if (!cleanSlug || cleanSlug.length > 40) {
    return null;
  }

  const supabase = createClient();

  // 1. Look up the share record by its unique slug
  const { data: share, error: shareError } = await supabase
    .from("shares")
    .select(
      "id, user_id, slug, hide_prices, allow_comments, category_ids, created_at"
    )
    .eq("slug", cleanSlug)
    .maybeSingle<Share>();

  if (shareError || !share) {
    return null;
  }

  const filterByCategories =
    Array.isArray(share.category_ids) && share.category_ids.length > 0;

  // Build queries for owner profile, categories, wishes, and (optionally) comments
  const profileQuery = supabase
    .from("profiles")
    .select("name, avatar_url")
    .eq("id", share.user_id)
    .maybeSingle<{ name: string | null; avatar_url: string | null }>();

  let categoriesQuery = supabase
    .from("categories")
    .select("id, user_id, name, emoji, color, created_at")
    .eq("user_id", share.user_id)
    .order("created_at", { ascending: true });

  if (filterByCategories) {
    categoriesQuery = categoriesQuery.in("id", share.category_ids);
  }

  let wishesQuery = supabase
    .from("wishes")
    .select(
      "id, user_id, name, description, link, price, currency, image_url, category_id, priority, status, position, created_at"
    )
    .eq("user_id", share.user_id)
    .order("position", { ascending: true })
    .order("created_at", { ascending: false });

  if (filterByCategories) {
    wishesQuery = wishesQuery.in("category_id", share.category_ids);
  }

  const commentsQuery = share.allow_comments
    ? supabase
        .from("comments")
        .select("id, share_id, wish_id, author_name, body, created_at")
        .eq("share_id", share.id)
        .order("created_at", { ascending: true })
        .returns<Comment[]>()
    : Promise.resolve({ data: [] as Comment[], error: null });

  const [profileRes, categoriesRes, wishesRes, commentsRes] = await Promise.all([
    profileQuery,
    categoriesQuery.returns<Category[]>(),
    wishesQuery.returns<Wish[]>(),
    commentsQuery,
  ]);

  // Graceful fallback if the "position" column migration hasn't been run yet
  let rawWishes: Wish[] = wishesRes.data ?? [];
  if (wishesRes.error?.code === "42703") {
    let fallbackQuery = supabase
      .from("wishes")
      .select(
        "id, user_id, name, description, link, price, currency, image_url, category_id, priority, status, created_at"
      )
      .eq("user_id", share.user_id)
      .order("created_at", { ascending: false });

    if (filterByCategories) {
      fallbackQuery = fallbackQuery.in("category_id", share.category_ids);
    }

    const fallbackRes = await fallbackQuery.returns<Omit<Wish, "position">[]>();
    rawWishes = (fallbackRes.data ?? []).map((wish, idx) => ({
      ...wish,
      position: idx,
    }));
  }

  const categories = categoriesRes.data ?? [];
  const categoryMap = new Map<string, Category>(
    categories.map((cat) => [cat.id, cat])
  );

  // Strip prices on the server when hide_prices is enabled so they are never leaked to the browser
  const wishes: WishWithCategory[] = rawWishes
    .map((wish) => ({
      ...wish,
      price: share.hide_prices
        ? null
        : wish.price !== null
        ? Number(wish.price)
        : null,
      position: typeof wish.position === "number" ? wish.position : 0,
      category: wish.category_id
        ? categoryMap.get(wish.category_id) ?? null
        : null,
    }))
    .sort((a, b) => {
      // Show "wanted" items first, then "got" items
      if (a.status !== b.status) {
        return a.status === "wanted" ? -1 : 1;
      }
      const rankDiff =
        PRIORITY_CONFIG[a.priority].rank - PRIORITY_CONFIG[b.priority].rank;
      if (rankDiff !== 0) return rankDiff;

      const posDiff = (a.position ?? 0) - (b.position ?? 0);
      if (posDiff !== 0) return posDiff;

      return (
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    });

  // Group comments by wish_id for O(1) lookup on each card
  const commentsByWishId: Record<string, Comment[]> = {};
  for (const comment of commentsRes.data ?? []) {
    if (!commentsByWishId[comment.wish_id]) {
      commentsByWishId[comment.wish_id] = [];
    }
    commentsByWishId[comment.wish_id].push(comment);
  }

  const ownerName = profileRes.data?.name?.trim() || "A friend";
  const ownerAvatar = profileRes.data?.avatar_url || null;

  return {
    share,
    owner: {
      name: ownerName,
      avatar_url: ownerAvatar,
    },
    categories,
    wishes,
    commentsByWishId,
  };
}
