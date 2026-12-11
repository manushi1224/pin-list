import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Sidebar from "@/components/layout/Sidebar";
import BottomTabBar from "@/components/layout/BottomTabBar";
import KeyboardShortcuts from "@/components/layout/KeyboardShortcuts";
import type { Profile } from "@/types/database";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = createClient();

  // Defense in depth: ensure the user is logged in (middleware also enforces this)
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Fetch profile for display name and avatar shown in the Sidebar
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, name, avatar_url, currency, created_at")
    .eq("id", user.id)
    .maybeSingle<Profile>();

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

  return (
    <div className="min-h-screen bg-background text-white">
      {/* Keyboard accessibility: allow jumping directly past navigation */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-accent focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-accent-foreground focus:shadow-lg"
      >
        Skip to main content
      </a>

      {/* Desktop keyboard shortcut listener ("N" to add a wish) */}
      <KeyboardShortcuts />

      {/* Tablet & desktop fixed left sidebar (224px on tablet md, 256px on desktop lg) */}
      <Sidebar
        name={displayName}
        email={user.email ?? ""}
        avatarUrl={avatarUrl}
      />

      {/* Main content area: balanced offset on tablet (md:pl-56) and desktop (lg:pl-64) */}
      <main
        id="main-content"
        className="min-h-screen pb-28 md:pb-10 md:pl-56 lg:pl-64"
      >
        <div className="mx-auto w-full max-w-7xl md:px-5 md:pt-5 lg:px-6 lg:pt-6">
          {children}
        </div>
      </main>

      {/* Mobile floating bottom tab bar (visible below 768px) */}
      <BottomTabBar />
    </div>
  );
}
