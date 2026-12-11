import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import LandingPage from "@/components/landing/LandingPage";

export const metadata: Metadata = {
  title: "WishNest — Your wishes in one place",
  description:
    "Save products from any store, organize them by category and priority, track your budget, and share one clean link with friends—no login required for visitors.",
  openGraph: {
    title: "WishNest — Your wishes in one place",
    description:
      "Save products from any store, organize them by category and priority, and share one clean link with friends.",
    type: "website",
    siteName: "WishNest",
  },
  twitter: {
    card: "summary_large_image",
    title: "WishNest — Your wishes in one place",
    description:
      "Save products from any store, organize them by category and priority, and share one clean link with friends.",
  },
};

export default async function RootPage() {
  let isAuthenticated = false;

  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    isAuthenticated = Boolean(user);
  } catch {
    // Non-blocking: render signed-out landing CTA if auth lookup fails
    isAuthenticated = false;
  }

  return <LandingPage isAuthenticated={isAuthenticated} />;
}
