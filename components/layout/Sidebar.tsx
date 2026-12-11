"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { Heart, PlusCircle, Share2, Settings, LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import InstallAppButton from "@/components/pwa/InstallAppButton";

interface SidebarProps {
  name: string;
  email: string;
  avatarUrl: string | null;
}

const NAV_ITEMS = [
  { href: "/list", label: "My List", icon: Heart },
  { href: "/add", label: "Add wish", icon: PlusCircle },
  { href: "/share", label: "Share", icon: Share2 },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

function getInitials(name: string, email: string): string {
  const source = name.trim() || email.trim();
  if (!source) return "W";
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export default function Sidebar({ name, email, avatarUrl }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();

  const [avatarFailed, setAvatarFailed] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const initials = getInitials(name, email);
  const showAvatarImage = Boolean(avatarUrl && !avatarFailed);

  async function handleLogout() {
    setIsSigningOut(true);
    try {
      await supabase.auth.signOut();
      toast.success("Logged out. See you soon!");
      router.replace("/login");
      router.refresh();
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <aside
      aria-label="Primary navigation"
      className="hidden md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-56 md:flex-col md:border-r md:border-white/[0.06] md:bg-[#121215] lg:w-64"
    >
      {/* Top wordmark (sentence case, clean, no generic gradient square box) */}
      <div className="px-5 pt-7 pb-6 lg:px-6 lg:pt-8 lg:pb-7">
        <Link
          href="/list"
          className="inline-flex items-baseline gap-1.5 group"
        >
          <span className="font-display text-[1.75rem] leading-none text-white transition group-hover:text-accent">
            WishNest
          </span>
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full bg-accent"
          />
        </Link>
      </div>

      {/* Navigation links (matches BottomTabBar's crisp white active pill) */}
      <nav className="flex-1 space-y-1 px-3">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.href ||
            (item.href !== "/share" && pathname.startsWith(`${item.href}/`));

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={`flex items-center justify-between gap-3 rounded-full px-4 py-2.5 text-sm transition-all duration-150 active:scale-[0.98] ${
                isActive
                  ? "bg-white font-semibold text-background shadow-sm"
                  : "font-medium text-zinc-400 hover:bg-white/[0.06] hover:text-white"
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={2.2} />
                <span>{item.label}</span>
              </span>
              {item.href === "/add" && (
                <kbd
                  className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
                    isActive
                      ? "bg-black/10 text-background/80"
                      : "bg-white/[0.06] text-zinc-400"
                  }`}
                >
                  N
                </kbd>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Optional PWA Install CTA (only shown when browser supports install) */}
      <div className="px-3 pb-3">
        <InstallAppButton variant="sidebar" />
      </div>

      {/* Bottom user profile row + logout button */}
      <div className="border-t border-white/[0.06] p-3 lg:p-4">
        <div className="flex items-center gap-3 rounded-2xl bg-card/80 p-2.5">
          {showAvatarImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={avatarUrl!}
              alt={`${name}'s avatar`}
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className="h-9 w-9 shrink-0 rounded-full object-cover"
            />
          ) : (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-bold text-accent-foreground">
              {initials}
            </span>
          )}

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">{name}</p>
            <p className="truncate text-xs text-zinc-400">{email}</p>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            disabled={isSigningOut}
            title="Log out"
            aria-label="Log out"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-zinc-400 transition-all duration-150 hover:bg-red-500/15 hover:text-red-300 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
