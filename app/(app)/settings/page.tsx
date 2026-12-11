import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import SettingsClient from "@/components/settings/SettingsClient";
import {
  SETTINGS_CURRENCIES,
  type SettingsCurrencyCode,
} from "@/lib/validations/settings";
import type { Category, Profile } from "@/types/database";

function normalizeSettingsCurrency(value?: string | null): SettingsCurrencyCode {
  const upper = (value ?? "INR").toUpperCase();
  const match = SETTINGS_CURRENCIES.find((c) => c.code === upper);
  return match ? match.code : "INR";
}

export default async function SettingsPage() {
  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Load profile, custom categories, and wish category assignments in parallel
  const [profileResult, categoriesResult, wishesResult] = await Promise.all([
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
      .select("category_id")
      .eq("user_id", user.id)
      .returns<{ category_id: string | null }[]>(),
  ]);

  const profile = profileResult.data;
  const categories = categoriesResult.data ?? [];
  const wishRows = wishesResult.data ?? [];

  const wishCountByCategory: Record<string, number> = {};
  for (const row of wishRows) {
    if (row.category_id) {
      wishCountByCategory[row.category_id] =
        (wishCountByCategory[row.category_id] ?? 0) + 1;
    }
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

  const initialCurrency = normalizeSettingsCurrency(profile?.currency);

  const loadError =
    profileResult.error || categoriesResult.error
      ? "We couldn't load all of your settings right now. Please refresh and try again."
      : null;

  return (
    <SettingsClient
      userId={user.id}
      email={user.email ?? ""}
      initialName={displayName}
      initialAvatarUrl={avatarUrl}
      initialCurrency={initialCurrency}
      initialCategories={categories}
      wishCountByCategory={wishCountByCategory}
      loadError={loadError}
    />
  );
}
