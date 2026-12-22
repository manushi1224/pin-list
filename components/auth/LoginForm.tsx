"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { trackEvent } from "@/lib/analytics";
import { createClient } from "@/lib/supabase/client";

type AuthMode = "login" | "signup";

interface LoginFormProps {
  initialError?: string;
  nextPath?: string;
}

export default function LoginForm({
  initialError,
  nextPath = "/list",
}: LoginFormProps) {
  const router = useRouter();
  const supabase = createClient();

  const [mode, setMode] = useState<AuthMode>("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [isEmailLoading, setIsEmailLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(
    initialError ?? null
  );
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const isBusy = isEmailLoading || isGoogleLoading;

  // Safe relative redirect target
  const safeNext =
    nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/list";

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode);
    setErrorMessage(null);
    setInfoMessage(null);
  }

  async function handleGoogleLogin() {
    setErrorMessage(null);
    setInfoMessage(null);
    setIsGoogleLoading(true);

    const callbackUrl = new URL("/auth/callback", window.location.origin);
    if (safeNext !== "/list") {
      callbackUrl.searchParams.set("next", safeNext);
    }

    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: callbackUrl.toString(),
      },
    });

    if (error) {
      setErrorMessage(error.message);
      setIsGoogleLoading(false);
    }
    // On success, the browser redirects to Google automatically
  }

  async function handleEmailSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMessage("Please enter both your email and password.");
      return;
    }

    setIsEmailLoading(true);

    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });

        if (error) {
          setErrorMessage(error.message);
          return;
        }

        trackEvent("login", { method: "email" });

        // Refresh so Server Components and middleware see the new session cookie
        router.replace(safeNext);
        router.refresh();
      } else {
        const callbackUrl = new URL("/auth/callback", window.location.origin);
        if (safeNext !== "/") {
          callbackUrl.searchParams.set("next", safeNext);
        }

        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            emailRedirectTo: callbackUrl.toString(),
            data: {
              // Used by our Supabase trigger (handle_new_user) to fill profiles.name
              full_name: fullName.trim() || undefined,
            },
          },
        });

        if (error) {
          setErrorMessage(error.message);
          return;
        }

        // If email confirmation is ON and the email is already registered,
        // Supabase returns a user with an empty identities array.
        if (
          data.user &&
          Array.isArray(data.user.identities) &&
          data.user.identities.length === 0
        ) {
          setErrorMessage(
            "An account with this email already exists. Try logging in instead."
          );
          return;
        }

        trackEvent("sign_up", { method: "email" });

        // If Supabase returned a session right away (email confirmation disabled)
        if (data.session) {
          router.replace(safeNext);
          router.refresh();
          return;
        }

        // Otherwise, email confirmation is enabled in Supabase
        setInfoMessage(
          `Account created! Check your inbox at ${trimmedEmail} and click the confirmation link to sign in.`
        );
        setPassword("");
      }
    } finally {
      setIsEmailLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Mode toggle tabs: Log in vs Sign up (matches BottomTabBar's crisp white pill) */}
      <div
        role="tablist"
        aria-label="Authentication mode"
        className="grid grid-cols-2 rounded-full bg-card p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "login"}
          disabled={isBusy}
          onClick={() => switchMode("login")}
          className={`rounded-full py-2 text-xs font-semibold transition sm:text-sm ${
            mode === "login"
              ? "bg-white text-background shadow-sm"
              : "text-zinc-400 hover:text-white"
          }`}
        >
          Log in
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "signup"}
          disabled={isBusy}
          onClick={() => switchMode("signup")}
          className={`rounded-full py-2 text-xs font-semibold transition sm:text-sm ${
            mode === "signup"
              ? "bg-white text-background shadow-sm"
              : "text-zinc-400 hover:text-white"
          }`}
        >
          Create account
        </button>
      </div>

      {/* Error banner */}
      {errorMessage && (
        <div
          role="alert"
          className="rounded-2xl bg-red-500/10 px-4 py-3 text-sm text-red-200 ring-1 ring-red-500/30"
        >
          {errorMessage}
        </div>
      )}

      {/* Success / confirmation info banner */}
      {infoMessage && (
        <div
          role="status"
          className="rounded-2xl bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200 ring-1 ring-emerald-500/30"
        >
          {infoMessage}
        </div>
      )}

      {/* Continue with Google button */}
      <button
        type="button"
        onClick={handleGoogleLogin}
        disabled={isBusy}
        className="flex w-full items-center justify-center gap-3 rounded-full bg-card px-4 py-3 text-sm font-medium text-white transition hover:bg-card-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isGoogleLoading ? (
          <span
            aria-hidden="true"
            className="h-4 w-4 animate-spin rounded-full border-2 border-zinc-400 border-t-white"
          />
        ) : (
          <svg
            aria-hidden="true"
            className="h-5 w-5"
            viewBox="0 0 24 24"
          >
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
            />
          </svg>
        )}
        <span>
          {isGoogleLoading ? "Redirecting to Google..." : "Continue with Google"}
        </span>
      </button>

      {/* Divider */}
      <div className="relative flex items-center">
        <div className="flex-grow border-t border-white/[0.08]" />
        <span className="mx-3 text-xs text-zinc-500">or with email</span>
        <div className="flex-grow border-t border-white/[0.08]" />
      </div>

      {/* Email + Password form */}
      <form onSubmit={handleEmailSubmit} className="space-y-3.5">
        {mode === "signup" && (
          <div>
            <label
              htmlFor="full-name"
              className="mb-1.5 block text-xs font-medium text-zinc-400"
            >
              Your name
            </label>
            <input
              id="full-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Priya Sharma"
              autoComplete="name"
              disabled={isBusy}
              className="w-full rounded-2xl bg-card px-4 py-3 text-sm text-white placeholder-zinc-500 outline-none transition focus:bg-[#222227] focus:ring-2 focus:ring-accent/80"
            />
          </div>
        )}

        <div>
          <label
            htmlFor="email"
            className="mb-1.5 block text-xs font-medium text-zinc-400"
          >
            Email
          </label>
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            disabled={isBusy}
            className="w-full rounded-2xl bg-card px-4 py-3 text-sm text-white placeholder-zinc-500 outline-none transition focus:bg-[#222227] focus:ring-2 focus:ring-accent/80"
          />
        </div>

        <div>
          <label
            htmlFor="password"
            className="mb-1.5 block text-xs font-medium text-zinc-400"
          >
            Password
          </label>
          <input
            id="password"
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={
              mode === "signup" ? "At least 6 characters" : "Enter your password"
            }
            autoComplete={
              mode === "login" ? "current-password" : "new-password"
            }
            disabled={isBusy}
            className="w-full rounded-2xl bg-card px-4 py-3 text-sm text-white placeholder-zinc-500 outline-none transition focus:bg-[#222227] focus:ring-2 focus:ring-accent/80"
          />
        </div>

        <button
          type="submit"
          disabled={isBusy}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-full bg-accent px-4 py-3.5 text-sm font-semibold text-accent-foreground transition hover:bg-accent-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isEmailLoading && (
            <span
              aria-hidden="true"
              className="h-4 w-4 animate-spin rounded-full border-2 border-accent-foreground/40 border-t-accent-foreground"
            />
          )}
          <span>
            {isEmailLoading
              ? mode === "login"
                ? "Logging in..."
                : "Creating account..."
              : mode === "login"
                ? "Log in"
                : "Create account"}
          </span>
        </button>
      </form>
    </div>
  );
}
