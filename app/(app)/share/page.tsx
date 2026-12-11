import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ShareClient, {
  type CategoryWithCount,
  type SharePreviewWish,
} from "@/components/share/ShareClient";
import type { Category, Profile, Share } from "@/types/database";

export default async function SharePage() {
  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Load profile, categories, wish category IDs (for counts), and existing share in parallel
  const [profileResult, categoriesResult, wishesResult, shareResult] =
    await Promise.all([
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
        .select("id, name, image_url, category_id")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .returns<SharePreviewWish[]>(),
      supabase
        .from("shares")
        .select(
          "id, user_id, slug, hide_prices, allow_comments, category_ids, created_at"
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle<Share>(),
    ]);

  const loadError =
    profileResult.error ||
    categoriesResult.error ||
    wishesResult.error ||
    shareResult.error
      ? "We couldn't load your share settings right now. Please refresh and try again."
      : null;

  const categories = categoriesResult.data ?? [];
  const wishes = wishesResult.data ?? [];

  // Count how many wishes belong to each category (and how many are uncategorized)
  const countByCategory = new Map<string, number>();
  let uncategorizedCount = 0;

  for (const wish of wishes) {
    if (wish.category_id) {
      countByCategory.set(
        wish.category_id,
        (countByCategory.get(wish.category_id) ?? 0) + 1
      );
    } else {
      uncategorizedCount += 1;
    }
  }

  const categoriesWithCounts: CategoryWithCount[] = categories.map((cat) => ({
    ...cat,
    productCount: countByCategory.get(cat.id) ?? 0,
  }));

  const ownerName =
    profileResult.data?.name ||
    (user.user_metadata?.full_name as string | undefined) ||
    (user.user_metadata?.name as string | undefined) ||
    user.email?.split("@")[0] ||
    "My";

  return (
    <ShareClient
      initialShare={shareResult.data ?? null}
      categories={categoriesWithCounts}
      previewWishes={wishes}
      totalWishCount={wishes.length}
      uncategorizedCount={uncategorizedCount}
      ownerName={ownerName}
      loadError={loadError}
    />
  );
}
