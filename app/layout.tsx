import type { Metadata } from "next";
import { connection } from "next/server";
import { SiteFooter } from "@/components/store/site-footer";
import { SiteHeader } from "@/components/store/site-header";
import { FloatingSocialLinks } from "@/components/store/floating-social-links";
import { AppProviders } from "@/components/store/app-providers";
import { RouteTransition } from "@/components/store/route-transition";
import { SmoothScrollProvider } from "@/components/store/smooth-scroll-provider";
import { Preloader } from "@/components/store/preloader";
import { ChapterNav } from "@/components/store/chapter-nav";
import { listStoreCategories } from "@/lib/catalog";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Tulsimalas — Japa malas",
    template: "%s | Tulsimalas",
  },
  description: "A focused, mobile-first place to explore japa malas.",
};

export const instant = false;

function SkipLink() {
  return (
    <a className="skip-to-content" href="#main-content">
      Skip to content
    </a>
  );
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  await connection();
  const categories = await listStoreCategories();

  return (
    <html
      lang="en"
      className="h-full antialiased"
      data-scroll-behavior="smooth"
      data-theme="light"
    >
      <body className="min-h-full">
        <AppProviders>
          <SmoothScrollProvider>
            <Preloader />
            <div
              aria-hidden="true"
              className="store-scroll-progress"
              data-store-scroll-progress
            />
            <SkipLink />
            <SiteHeader categories={categories} />
            <RouteTransition>{children}</RouteTransition>
            <ChapterNav />
            <SiteFooter categories={categories} />
            <FloatingSocialLinks />
          </SmoothScrollProvider>
        </AppProviders>
      </body>
    </html>
  );
}
