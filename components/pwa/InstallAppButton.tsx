"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { trackEvent } from "@/lib/analytics";

// Deduplicate events when InstallAppButton is mounted in both Sidebar and Header
let hasTrackedInstallPrompt = false;
let hasTrackedAppInstalled = false;

/**
 * Browser's non-standard BeforeInstallPromptEvent type (Chrome, Edge, Android).
 * Safari on iOS does not fire this event — iOS users install via Share -> Add to Home Screen.
 */
interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
  prompt(): Promise<void>;
}

interface InstallAppButtonProps {
  /** "sidebar" renders a full-width button for the desktop/tablet sidebar;
   *  "header" renders a compact pill button for the mobile/top header. */
  variant?: "sidebar" | "header";
  className?: string;
}

export default function InstallAppButton({
  variant = "sidebar",
  className = "",
}: InstallAppButtonProps) {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isPrompting, setIsPrompting] = useState(false);

  useEffect(() => {
    // Check if the app is already running in standalone PWA mode
    const standaloneMedia = window.matchMedia("(display-mode: standalone)");
    const isIosStandalone =
      "standalone" in window.navigator &&
      Boolean((window.navigator as { standalone?: boolean }).standalone);

    if (standaloneMedia.matches || isIosStandalone) {
      setIsInstalled(true);
      return;
    }

    function handleBeforeInstallPrompt(event: Event) {
      // Prevent the browser's default mini-infobar so we can trigger it from our button
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
      if (!hasTrackedInstallPrompt) {
        hasTrackedInstallPrompt = true;
        trackEvent("pwa_install_prompt_shown");
      }
    }

    function handleAppInstalled() {
      setIsInstalled(true);
      setDeferredPrompt(null);
      if (!hasTrackedAppInstalled) {
        hasTrackedAppInstalled = true;
        trackEvent("pwa_installed");
      }
      toast.success("Pinlist installed! You can launch it from your home screen.");
    }

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  // Only render when the browser explicitly allows installation and it's not installed yet
  if (isInstalled || !deferredPrompt) {
    return null;
  }

  async function handleInstallClick() {
    if (!deferredPrompt || isPrompting) return;

    setIsPrompting(true);
    try {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === "accepted") {
        setDeferredPrompt(null);
      }
    } catch {
      toast.error("Could not open the install prompt. Please try again.");
    } finally {
      setIsPrompting(false);
    }
  }

  if (variant === "header") {
    return (
      <button
        type="button"
        onClick={handleInstallClick}
        disabled={isPrompting}
        aria-label="Install Pinlist app"
        className={`inline-flex items-center gap-1.5 rounded-full border border-accent/60 bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground shadow-sm transition hover:bg-accent-hover active:scale-95 disabled:opacity-60 ${className}`}
      >
        <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Install app</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleInstallClick}
      disabled={isPrompting}
      aria-label="Install Pinlist app"
      className={`flex w-full items-center justify-center gap-2 rounded-xl border border-accent/40 bg-accent/15 px-3.5 py-2.5 text-xs font-semibold text-accent transition hover:bg-accent hover:text-accent-foreground active:scale-[0.98] disabled:opacity-60 ${className}`}
    >
      <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{isPrompting ? "Opening..." : "Install app"}</span>
    </button>
  );
}
