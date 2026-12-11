"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { SplitText } from "gsap/SplitText";
import { AddressBook } from "@/components/store/profile/address-card";
import { OrderThread } from "@/components/store/profile/order-thread";
import { ProfileDetails } from "@/components/store/profile/profile-details";
import { SectionRail } from "@/components/store/profile/section-rail";
import {
  profileSections,
  readProfileSection,
  type ProfileSectionId,
  type ProfileUser,
} from "@/components/store/profile/sections";
import { prefersReducedMotion } from "@/components/store/motion-config";
import { WishlistPageView } from "@/components/store/wishlist-page-view";

export type { ProfileUser };

function memberSince(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

export function ProfileShell({ user }: { user: ProfileUser }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [section, setSection] = useState<ProfileSectionId | null>(null);
  const since = memberSince(user.createdAt);
  const active = section ?? "orders";

  useEffect(() => {
    const apply = () => setSection(readProfileSection());
    apply();
    window.addEventListener("hashchange", apply);
    window.addEventListener("popstate", apply);
    return () => {
      window.removeEventListener("hashchange", apply);
      window.removeEventListener("popstate", apply);
    };
  }, []);

  useLayoutEffect(() => {
    const heading = headingRef.current;
    const ring = ringRef.current;
    if (!heading) return;
    if (prefersReducedMotion()) return;

    gsap.registerPlugin(SplitText);
    const split = SplitText.create(heading, {
      type: "chars",
      mask: "chars",
      aria: "auto",
    });
    const intro = gsap.from(split.chars, {
      yPercent: 110,
      stagger: 0.016,
      duration: 0.55,
      ease: "power3.out",
    });

    const onMove = (event: PointerEvent) => {
      if (!ring) return;
      const x = (event.clientX / window.innerWidth - 0.5) * 14;
      const y = (event.clientY / window.innerHeight - 0.5) * 10;
      gsap.to(ring, { x, y, duration: 0.8, overwrite: true, ease: "power2.out" });
    };
    window.addEventListener("pointermove", onMove);

    return () => {
      intro.kill();
      split.revert();
      window.removeEventListener("pointermove", onMove);
    };
  }, [user.name]);

  function selectSection(next: ProfileSectionId) {
    if (next === section) return;
    const url = `${window.location.pathname}${window.location.search}#${next}`;
    window.history.pushState(null, "", url);
    const panel = panelRef.current;
    if (!panel || prefersReducedMotion()) {
      setSection(next);
      return;
    }
    gsap.to(panel, {
      x: -28,
      autoAlpha: 0,
      duration: 0.22,
      ease: "power2.in",
      overwrite: true,
      onComplete: () => setSection(next),
    });
  }

  const label = profileSections.find((item) => item.id === active)?.label ?? "Orders";

  return (
    <main className="altar-desk" data-section={active}>
      <div aria-hidden="true" className="altar-ring" ref={ringRef}>
        <svg viewBox="0 0 160 160">
          <circle cx="80" cy="80" r="58" />
          <circle cx="80" cy="22" r="6" />
          <circle cx="132" cy="58" r="5" />
          <circle cx="118" cy="118" r="6" />
          <circle cx="46" cy="124" r="5" />
          <circle cx="28" cy="68" r="6" />
        </svg>
      </div>
      <div className="altar-desk__inner">
        <header className="altar-hero">
          <p className="section-kicker">Your space</p>
          <h1 ref={headingRef}>Hello, {user.name}</h1>
          {since ? <p className="altar-since">Member since {since}</p> : null}
        </header>
        <div className="altar-layout">
          <SectionRail active={active} onSelect={selectSection} />
          <div className="altar-stage">
            <p className="sr-only" aria-live="polite">
              {label}
            </p>
            {section ? (
              <div className="altar-panel" key={section} ref={panelRef}>
                {section === "orders" ? <OrderThread /> : null}
                {section === "wishlist" ? (
                  <section aria-labelledby="profile-wishlist-title">
                    <p className="section-kicker">Your saved pieces</p>
                    <h2 className="altar-section-title" id="profile-wishlist-title">
                      Wishlist
                    </h2>
                    <WishlistPageView />
                  </section>
                ) : null}
                {section === "addresses" ? <AddressBook /> : null}
                {section === "details" ? <ProfileDetails user={user} /> : null}
              </div>
            ) : (
              <p className="text-sm text-store-muted" role="status">
                Loading your space…
              </p>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
