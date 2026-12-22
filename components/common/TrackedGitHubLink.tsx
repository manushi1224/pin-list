"use client";

import type { ReactNode } from "react";
import { trackEvent, type GitHubLinkLocation } from "@/lib/analytics";

interface TrackedGitHubLinkProps {
  href: string;
  location: GitHubLinkLocation;
  className?: string;
  ariaLabel?: string;
  children: ReactNode;
}

export default function TrackedGitHubLink({
  href,
  location,
  className,
  ariaLabel,
  children,
}: TrackedGitHubLinkProps) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={ariaLabel}
      onClick={() => trackEvent("github_link_clicked", { location })}
      className={className}
    >
      {children}
    </a>
  );
}
