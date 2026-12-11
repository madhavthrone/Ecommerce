"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

const POLICIES = [
  { href: "/privacy-policy", title: "Privacy policy" },
  { href: "/shipping-policy", title: "Shipping & delivery" },
  { href: "/returns-refunds", title: "Returns & refunds" },
  { href: "/terms-and-conditions", title: "Terms & conditions" },
];

export function PolicyChips({ currentPath }: { currentPath: string }) {
  const navRef = useRef<HTMLElement>(null);
  const activeIndex = Math.max(
    POLICIES.findIndex((policy) => policy.href === currentPath),
    0,
  );

  useEffect(() => {
    const nav = navRef.current;
    const activeLink = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (
      !nav ||
      !activeLink ||
      !window.matchMedia("(max-width: 700px)").matches
    ) {
      return;
    }
    nav.scrollTo({
      left: Math.max(
        0,
        activeLink.offsetLeft - (nav.clientWidth - activeLink.offsetWidth) / 2,
      ),
      behavior: "instant",
    });
  }, [currentPath]);

  return (
    <nav
      aria-label="Policies"
      className="policy-chips"
      ref={navRef}
      style={{ "--policy-index": activeIndex } as React.CSSProperties}
    >
      <span aria-hidden="true" className="policy-chips__indicator" />
      {POLICIES.map((policy) => (
        <Link
          aria-current={policy.href === currentPath ? "page" : undefined}
          className="policy-chips__link"
          href={policy.href}
          key={policy.href}
        >
          {policy.title}
        </Link>
      ))}
    </nav>
  );
}
