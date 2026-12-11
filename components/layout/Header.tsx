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
    <header className="bg-header-gradient px-5 py-7 shadow-lg sm:px-8 sm:py-9 md:rounded-2xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {/* Left: Big Anton title */}
        <div className="min-w-0">
          <h1 className="font-display text-4xl tracking-wide text-white sm:text-5xl">
            My wishlist
          </h1>
          <p className="mt-1 text-xs text-white/85 sm:text-sm">
            Keep track of everything you love in one place.
          </p>
        </div>

        {/* Right: Mobile Install CTA + Greeting & Avatar */}
        <div className="flex shrink-0 items-center gap-2.5">
          <InstallAppButton variant="header" className="md:hidden" />

          <div ref={menuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setIsMenuOpen((prev) => !prev)}
              aria-label={`Account menu for ${name}`}
              aria-expanded={isMenuOpen}
              aria-haspopup="menu"
              className="flex items-center gap-3 rounded-full border border-white/20 bg-black/20 py-1.5 pl-3.5 pr-1.5 text-right text-white backdrop-blur-sm transition hover:bg-black/35"
            >
            <div className="hidden text-right sm:block">
              <p className="text-xs text-white/75">Hello,</p>
              <p className="max-w-[140px] truncate text-sm font-semibold leading-tight">
                {firstName}
              </p>
            </div>
            <span className="max-w-[100px] truncate text-xs font-medium sm:hidden">
              Hello, {firstName}
            </span>

            {showAvatarImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={avatarUrl!}
                alt={`${name}'s avatar`}
                width={40}
                height={40}
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="h-9 w-9 shrink-0 rounded-full border-2 border-white/40 object-cover sm:h-10 sm:w-10"
              />
            ) : (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-white/40 bg-accent text-xs font-bold text-accent-foreground sm:h-10 sm:w-10 sm:text-sm">
                {initials}
              </span>
            )}
          </button>

          {/* Profile dropdown */}
          {isMenuOpen && (
            <div
              role="menu"
              className="absolute right-0 z-50 mt-2 w-56 overflow-hidden rounded-2xl border border-border bg-card p-2 text-left shadow-2xl"
            >
              <div className="px-3 py-2">
                <p className="truncate text-sm font-semibold text-white">
                  {name}
                </p>
                <p className="truncate text-xs text-zinc-400">{email}</p>
              </div>

              <div className="my-1 border-t border-border" />

              <Link
                href="/settings"
                role="menuitem"
                onClick={() => setIsMenuOpen(false)}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-zinc-200 transition hover:bg-card-hover hover:text-white"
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
