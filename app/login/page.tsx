import type { Metadata } from "next";
import LoginForm from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Log in — WishNest",
  description: "Sign in to manage and share your WishNest wishlist.",
};

interface LoginPageProps {
  searchParams: {
    error?: string;
    next?: string;
  };
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <main
      className="flex min-h-screen items-center justify-center bg-background px-5 py-10"
      style={{
        backgroundImage:
          "radial-gradient(ellipse 75% 45% at 50% 0%, rgba(200, 62, 27, 0.32) 0%, rgba(14, 14, 16, 0) 100%)",
      }}
    >
      <div className="w-full max-w-sm space-y-7">
        {/* Clean editorial brand heading (matches reference welcome screen) */}
        <header className="text-center">
          <div className="inline-flex items-baseline gap-1.5">
            <span className="font-display text-2xl leading-none text-white">
              WishNest
            </span>
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-accent"
            />
          </div>
          <h1 className="mt-4 font-display text-4xl leading-[1.05] text-white sm:text-5xl">
            Your wishes in one place
          </h1>
          <p className="mt-2.5 text-sm text-zinc-400">
            Collect everything you want and share it with friends.
          </p>
        </header>

        {/* Borderless auth controls */}
        <LoginForm
          initialError={searchParams.error}
          nextPath={searchParams.next}
        />
      </div>
    </main>
  );
}
