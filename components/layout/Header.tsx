"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, Settings } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import InstallAppButton from "@/components/pwa/InstallAppButton";

interface HeaderProps {
  name: string;
  email: string;
  avatarUrl: string | null;
}

function getFirstName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "Friend";
  return trimmed.split(/\s+/)[0];
}

function getInitials(name: string, email: string): string {
  const source = name.trim() || email.trim();
  if (!source) return "W";
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export default function Header({ name, email, avatarUrl }: HeaderProps) {
  const router = useRouter();
  const supabase = createClient();

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const firstName = getFirstName(name);
  const initials = getInitials(name, email);
  const showAvatarImage = Boolean(avatarUrl && !avatarFailed);

  // Close profile dropdown on outside click or Escape
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  async function handleLogout() {
    setIsSigningOut(true);
    try {
      await supabase.auth.signOut();
      router.replace("/login");
      router.refresh();
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <header className="px-5 pb-3 pt-6 sm:px-6 sm:pt-7 md:px-7">
      <div className="flex items-center justify-between gap-4">
        {/* Left: Sentence-case Anton display title (no filler subtitle) */}
        <h1 className="min-w-0 font-display text-[2.5rem] leading-none text-white sm:text-5xl">
          My wishlist
        </h1>

        {/* Right: Mobile Install CTA + unboxed Greeting & Avatar */}
        <div className="flex shrink-0 items-center gap-3">
          <InstallAppButton variant="header" className="md:hidden" />

          <div ref={menuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setIsMenuOpen((prev) => !prev)}
              aria-label={`Account menu for ${name}`}
              aria-expanded={isMenuOpen}
              aria-haspopup="menu"
              className="group flex items-center gap-2.5 rounded-full py-0.5 pl-2 pr-0.5 text-right text-white transition hover:opacity-90 active:scale-[0.98]"
            >
              <div className="text-right leading-tight">
                <p className="text-[11px] font-normal text-white/75 sm:text-xs">
                  Hello,
                </p>
                <p className="max-w-[110px] truncate text-xs font-medium text-white sm:max-w-[150px] sm:text-sm">
                  {firstName}
                </p>
              </div>

              {showAvatarImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarUrl!}
                  alt={`${name}'s avatar`}
                  width={42}
                  height={42}
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="h-10 w-10 shrink-0 rounded-full object-cover ring-2 ring-white/25 transition group-hover:ring-white/50 sm:h-11 sm:w-11"
                />
              ) : (
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-bold text-accent-foreground ring-2 ring-white/25 sm:h-11 sm:w-11 sm:text-sm">
                  {initials}
                </span>
              )}
            </button>

            {/* Profile dropdown */}
            {isMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 z-50 mt-2.5 w-56 overflow-hidden rounded-2xl bg-[#18181B] p-1.5 text-left shadow-2xl ring-1 ring-white/10"
              >
                <div className="px-3 py-2">
                  <p className="truncate text-sm font-semibold text-white">
                    {name}
                  </p>
                  <p className="truncate text-xs text-zinc-400">{email}</p>
                </div>

                <div className="my-1 border-t border-white/[0.06]" />

                <Link
                  href="/settings"
                  role="menuitem"
                  onClick={() => setIsMenuOpen(false)}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-zinc-200 transition hover:bg-white/[0.06] hover:text-white"
                >
                  <Settings className="h-4 w-4 text-zinc-400" />
                  <span>Settings</span>
                </Link>

                <button
                  type="button"
                  role="menuitem"
                  onClick={handleLogout}
                  disabled={isSigningOut}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-red-400 transition hover:bg-red-500/10 hover:text-red-300 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <LogOut className="h-4 w-4" />
                  <span>{isSigningOut ? "Logging out..." : "Log out"}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
