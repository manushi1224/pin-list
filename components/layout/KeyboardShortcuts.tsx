"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

/**
 * Global desktop keyboard shortcuts for authenticated app pages:
 * - Press "N" (when not typing in a field) to jump straight to /add.
 */
export default function KeyboardShortcuts() {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      // Only trigger on desktop viewports (768px and above)
      if (!window.matchMedia("(min-width: 768px)").matches) return;

      // Ignore modified key combos (Ctrl+N, Cmd+N, Alt+N) or repeated key holds
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) {
        return;
      }

      // Ignore when the user is typing in an input, textarea, select, or editable element
      const target = event.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (
          tag === "INPUT" ||
          tag === "TEXTAREA" ||
          tag === "SELECT" ||
          target.isContentEditable
        ) {
          return;
        }
      }

      if (event.key.toLowerCase() === "n" && pathname !== "/add") {
        event.preventDefault();
        router.push("/add");
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [pathname, router]);

  return null;
}
