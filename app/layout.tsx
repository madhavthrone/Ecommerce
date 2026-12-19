import type { Metadata } from "next";
import type { ReactNode } from "react";
import { connection } from "next/server";
import { SiteFooter } from "@/components/store/site-footer";
import { SiteHeader } from "@/components/store/site-header";
import { FloatingSocialLinks } from "@/components/store/floating-social-links";
import { AppProviders } from "@/components/store/app-providers";
import { RouteTransition } from "@/components/store/route-transition";
import { SmoothScrollProvider } from "@/components/store/smooth-scroll-provider";
import { Preloader } from "@/components/store/preloader";
import { listStoreCategories } from "@/lib/catalog";
import { storePhoneNumber } from "@/lib/store-social-links";
import { JsonLdScript } from "@/components/store/json-ld-script";
import { getSiteOrigin } from "@/lib/site-url";
import { getStoreSettings } from "@/lib/store-settings";
import "./globals.css";

const siteOrigin = getSiteOrigin();
const organizationId = `${siteOrigin}/#organization`;
const websiteId = `${siteOrigin}/#website`;

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin),
  title: {
    default: "Tulsimalas — Japa malas",
    template: "%s | Tulsimalas",
  },
  description:
    "Browse Tulsimalas japa malas and explore product details, prices, and availability across the catalogue.",
  openGraph: {
    type: "website",
    siteName: "Tulsimalas",
    title: "Tulsimalas — Japa malas",
    description:
      "Browse Tulsimalas japa malas and explore product details, prices, and availability across the catalogue.",
  },
  twitter: {
    card: "summary",
    title: "Tulsimalas — Japa malas",
    description:
      "Browse Tulsimalas japa malas and explore product details, prices, and availability across the catalogue.",
  },
};

export const instant = false;

function SkipLink() {
  return (
    <a className="skip-to-content" href="#main-content">
      Skip to content
    </a>
  );
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  await connection();
  const [categories, storeSettings] = await Promise.all([
    listStoreCategories(),
    getStoreSettings(),
  ]);

  return (
    <html
      lang="en"
      className="h-full antialiased"
      data-scroll-behavior="smooth"
      data-theme="light"
    >
      <body className="min-h-full">
        <JsonLdScript
          data={{
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": ["Organization", "OnlineStore"],
                "@id": organizationId,
                name: "Tulsimalas",
                url: siteOrigin,
                logo: `${siteOrigin}/brand/tulsimalas-logo.svg`,
                description:
                  "Browse Tulsimalas japa malas and explore product details, prices, and availability across the catalogue.",
                sameAs: ["https://tulsimalastore.in"],
                ...(storePhoneNumber ? { telephone: storePhoneNumber } : {}),
              },
              {
                "@type": "WebSite",
                "@id": websiteId,
                url: siteOrigin,
                name: "Tulsimalas",
                description:
                  "Browse Tulsimalas japa malas and explore product details, prices, and availability across the catalogue.",
                publisher: { "@id": organizationId },
                potentialAction: {
                  "@type": "SearchAction",
                  target: {
                    "@type": "EntryPoint",
                    urlTemplate: `${siteOrigin}/search?q={search_term_string}`,
                  },
                  "query-input": "required name=search_term_string",
                },
              },
            ],
          }}
        />
        <AppProviders>
          <SmoothScrollProvider>
            <Preloader />
            <div
              aria-hidden="true"
              className="store-scroll-progress"
              data-store-scroll-progress
            />
            <SkipLink />
            <SiteHeader
              categories={categories}
              codEnabled={storeSettings.codEnabled}
              freeShippingThresholdPaise={storeSettings.freeShippingThresholdPaise}
            />
            <RouteTransition>{children}</RouteTransition>
            <SiteFooter categories={categories} />
            <FloatingSocialLinks />
          </SmoothScrollProvider>
        </AppProviders>
      </body>
    </html>
  );
}
