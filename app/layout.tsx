import type { Metadata } from "next";
import { connection } from "next/server";
import { SiteFooter } from "@/components/store/site-footer";
import { SiteHeader } from "@/components/store/site-header";
import { FloatingSocialLinks } from "@/components/store/floating-social-links";
import { AppProviders } from "@/components/store/app-providers";
import { RouteTransition } from "@/components/store/route-transition";
import { listStoreCategories } from "@/lib/catalog";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Morrow — Japa malas",
    template: "%s | Morrow",
  },
  description:
    "A focused, mobile-first storefront for browsing japa malas.",
};

export const instant = false;

export default async function RootLayout({
  children,
}: LayoutProps<"/">) {
  await connection();
  const categories = await listStoreCategories();

  return (
    <html lang="en" className="h-full antialiased" data-theme="light">
      <body className="min-h-full">
        <AppProviders>
          <SiteHeader categories={categories} />
          <RouteTransition>{children}</RouteTransition>
          <SiteFooter categories={categories} />
          <FloatingSocialLinks />
        </AppProviders>
      </body>
    </html>
  );
}
