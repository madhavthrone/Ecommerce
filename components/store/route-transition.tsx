"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export function RouteTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isQuietRoute =
    pathname.startsWith("/admin") ||
    pathname === "/checkout" ||
    pathname.startsWith("/orders");

  return (
    <div
      className={`route-transition${isQuietRoute ? " route-transition--quiet" : ""}`}
      key={pathname}
    >
      {children}
    </div>
  );
}
