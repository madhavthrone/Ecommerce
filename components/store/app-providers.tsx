"use client";

import { LinkProvider } from "@astryxdesign/core/Link";
import { Theme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral/built";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { CartProvider } from "@/components/store/cart-provider";
import { CartDrawer } from "@/components/store/cart-drawer";
import { NetworkStatusBanner } from "@/components/store/network-status-banner";
import { WishlistProvider } from "@/components/store/wishlist-provider";
import { RecentlyViewedProvider } from "@/components/store/recently-viewed-provider";
import { subscribeSessionEvents } from "@/lib/session-sync";
import { clearCheckoutSessionKeys } from "@/lib/browser-storage";
import { LanguageProvider } from "@/components/store/language-provider";

function SessionTabSync() {
  const router = useRouter();

  useEffect(() => {
    return subscribeSessionEvents((type) => {
      if (type === "sign-out") {
        clearCheckoutSessionKeys();
      }
      router.refresh();
    });
  }, [router]);

  return null;
}

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <Theme theme={neutralTheme} mode="light">
      <LinkProvider component={Link}>
        <LanguageProvider>
          <CartProvider>
            <WishlistProvider>
              <RecentlyViewedProvider>
                <SessionTabSync />
                <NetworkStatusBanner />
                {children}
                <CartDrawer />
              </RecentlyViewedProvider>
            </WishlistProvider>
          </CartProvider>
        </LanguageProvider>
      </LinkProvider>
    </Theme>
  );
}
