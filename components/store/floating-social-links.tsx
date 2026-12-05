"use client";

import { usePathname } from "next/navigation";

const platforms = ["Instagram", "Facebook", "YouTube"] as const;
type SocialPlatform = (typeof platforms)[number];

export function FloatingSocialLinks() {
  const pathname = usePathname();
  if (pathname.startsWith("/admin")) return null;

  return (
    <nav
      aria-label="Social profiles; official links are not configured"
      className="floating-social-links"
    >
      {platforms.map((platform) => (
        <button
          aria-label={`${platform} link not configured`}
          className="floating-social-links__button"
          disabled
          key={platform}
          title={`Official ${platform} profile link not configured`}
          type="button"
        >
          <SocialIcon platform={platform} />
        </button>
      ))}
    </nav>
  );
}

function SocialIcon({ platform }: { platform: SocialPlatform }) {
  if (platform === "Facebook") {
    return (
      <span aria-hidden="true" className="floating-social-links__facebook">
        f
      </span>
    );
  }

  if (platform === "Instagram") {
    return (
      <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
        <rect height="18" rx="5" stroke="currentColor" strokeWidth="1.7" width="18" x="3" y="3" />
        <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.7" />
        <circle cx="17.5" cy="6.8" fill="currentColor" r="1" />
      </svg>
    );
  }

  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <path
        d="M21 7.3a2.5 2.5 0 0 0-1.8-1.8C17.6 5 12 5 12 5s-5.6 0-7.2.5A2.5 2.5 0 0 0 3 7.3 26 26 0 0 0 2.5 12a26 26 0 0 0 .5 4.7 2.5 2.5 0 0 0 1.8 1.8C6.4 19 12 19 12 19s5.6 0 7.2-.5a2.5 2.5 0 0 0 1.8-1.8 26 26 0 0 0 .5-4.7 26 26 0 0 0-.5-4.7Z"
        fill="currentColor"
      />
      <path d="m10 15.5 5-3.5-5-3.5v7Z" fill="var(--store-paper)" />
    </svg>
  );
}
