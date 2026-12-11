import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Header from "@/components/layout/Header";
import WishListClient from "@/components/wishes/WishListClient";
import type { WishWithCategory } from "@/lib/wishes";
import type { Category, Comment, Profile, Wish } from "@/types/database";

export default async function MyListPage() {
  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Fetch profile, categories, wishes, and friend comments (on the owner's shares) in parallel
  const [
    profileResult,
    categoriesResult,
    wishesResultWithPosition,
    commentsResult,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, name, avatar_url, currency, created_at")
      .eq("id", user.id)
      .maybeSingle<Profile>(),
    supabase
      .from("categories")
      .select("id, user_id, name, emoji, color, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true })
      .returns<Category[]>(),
    supabase
      .from("wishes")
      .select(
        "id, user_id, name, description, link, price, currency, image_url, category_id, priority, status, position, created_at"
      )
      .eq("user_id", user.id)
      .order("position", { ascending: true })
      .order("created_at", { ascending: false })
      .returns<Wish[]>(),
    supabase
      .from("comments")
      .select(
        "id, share_id, wish_id, author_name, body, created_at, shares!inner(user_id)"
      )
      .eq("shares.user_id", user.id)
      .order("created_at", { ascending: false }),
  ]);

  // Graceful fallback if the user hasn't run the "position" migration SQL yet
  let rawWishes: Wish[] = wishesResultWithPosition.data ?? [];
  let wishesError = wishesResultWithPosition.error;

  if (wishesError?.code === "42703") {
    const fallbackResult = await supabase
      .from("wishes")
      .select(
        "id, user_id, name, description, link, price, currency, image_url, category_id, priority, status, created_at"
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .returns<Omit<Wish, "position">[]>();

    wishesError = fallbackResult.error;
    rawWishes = (fallbackResult.data ?? []).map((wish, index) => ({
      ...wish,
      position: index,
    }));
  }

  const profile = profileResult.data;
  const categories = categoriesResult.data ?? [];

  const loadError =
    profileResult.error || categoriesResult.error || wishesError
      ? "We couldn't load your wishlist right now. Please refresh or check that supabase/schema.sql has been run."
      : null;

  // Map each wish to its full category object for easy rendering
  const categoryMap = new Map<string, Category>(
    categories.map((cat) => [cat.id, cat])
  );

  const wishes: WishWithCategory[] = rawWishes.map((wish) => ({
    ...wish,
    // Postgres numeric columns can arrive as strings; ensure price is a clean number or null
    price: wish.price !== null ? Number(wish.price) : null,
    position: typeof wish.position === "number" ? wish.position : 0,
    category: wish.category_id ? categoryMap.get(wish.category_id) ?? null : null,
  }));

  // Group friend comments by wish_id so each card can show its comment count & modal
  const commentsByWishId: Record<string, Comment[]> = {};
  for (const row of commentsResult.data ?? []) {
    const comment: Comment = {
      id: row.id,
      share_id: row.share_id,
      wish_id: row.wish_id,
      author_name: row.author_name,
      body: row.body,
      created_at: row.created_at,
    };
    if (!commentsByWishId[comment.wish_id]) {
      commentsByWishId[comment.wish_id] = [];
    }
    commentsByWishId[comment.wish_id].push(comment);
  }

  const displayName =
    profile?.name ||
    (user.user_metadata?.full_name as string | undefined) ||
    (user.user_metadata?.name as string | undefined) ||
    user.email?.split("@")[0] ||
    "Friend";

  const avatarUrl =
    profile?.avatar_url ||
    (user.user_metadata?.avatar_url as string | undefined) ||
    (user.user_metadata?.picture as string | undefined) ||
    null;

  const currency = profile?.currency || "INR";

  return (
    <div className="space-y-6">
      {/* Orange-to-red gradient header with "My wishlist", greeting, and avatar */}
      <Header
        name={displayName}
        email={user.email ?? ""}
        avatarUrl={avatarUrl}
      />

      {/* Interactive wishlist with filters, search, sort, budget summary, and card grid */}
      <WishListClient
        initialWishes={wishes}
        initialCommentsByWishId={commentsByWishId}
        categories={categories}
        currency={currency}
        loadError={loadError}
      />
    </div>
  );
}
