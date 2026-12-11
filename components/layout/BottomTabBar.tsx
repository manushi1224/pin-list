"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart, Plus, Share2 } from "lucide-react";

const TABS = [
  { href: "/list", label: "My List", icon: Heart },
  { href: "/add", label: "Add", icon: Plus },
  { href: "/share", label: "Share", icon: Share2 },
] as const;

export default function BottomTabBar() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-4 z-40 mx-auto w-[calc(100%-2rem)] max-w-sm md:hidden"
    >
      {/* Floating frosted dark pill dock */}
      <div className="grid grid-cols-3 gap-1 rounded-full border border-white/10 bg-card/90 p-1.5 shadow-2xl backdrop-blur-xl">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive =
            pathname === tab.href ||
            (tab.href !== "/share" && pathname.startsWith(`${tab.href}/`));

          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={isActive ? "page" : undefined}
              className={`flex items-center justify-center gap-1.5 rounded-full px-3 py-2.5 text-xs transition-all duration-150 active:scale-95 ${
                isActive
                  ? "bg-white font-semibold text-background shadow-md"
                  : "font-medium text-zinc-400 hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" strokeWidth={2.3} />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
