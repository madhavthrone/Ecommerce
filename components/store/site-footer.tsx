"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ScrollReveal } from "@/components/store/scroll-reveal";
import type { StoreCategory } from "@/lib/store-data";
import {
  instagramProfileUrl,
  whatsappChatUrl,
} from "@/lib/store-social-links";

export function SiteFooter({ categories }: { categories: StoreCategory[] }) {
  const pathname = usePathname();

  if (pathname === "/checkout") {
    return (
      <footer className="checkout-shell-footer">
        <nav aria-label="Checkout policies" className="page-shell">
          <Link href="/privacy-policy">Privacy</Link>
          <Link href="/shipping-policy">Shipping</Link>
          <Link href="/returns-refunds">Returns</Link>
          <Link href="/terms-and-conditions">Terms</Link>
        </nav>
      </footer>
    );
  }

  return (
    <footer
      id="about"
      className="store-footer relative bg-store-ink text-white"
    >
      <div className="store-footer__bar page-shell">
        <div className="store-footer__wordmark" aria-hidden="true">
          Tulsimalas.
        </div>
        <a className="store-footer__top" href="#main-content">
          Back to top ↑
        </a>
      </div>
      <div className="store-footer__content page-shell">
        <ScrollReveal className="store-footer-column">
          <div>
            <Link
              href="/"
              className="text-lg font-semibold tracking-[0.18em] text-white no-underline"
            >
              Tulsimalas.
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-7 text-white/65">
              A focused catalogue for japa malas. Product and policy details
              will be updated as the store is prepared.
            </p>
          </div>
        </ScrollReveal>
        <ScrollReveal className="store-footer-column" delay={55}>
          <div>
            <p className="section-kicker !text-white/50">Explore</p>
            <div className="mt-5 flex flex-col gap-3">
              <Link className="footer-link" href="/categories">
                All categories
              </Link>
              {categories.map((category) => (
                <Link
                  className="footer-link"
                  href={`/category/${category.slug}`}
                  key={category.slug}
                >
                  {category.name}
                </Link>
              ))}
            </div>
          </div>
        </ScrollReveal>
        <ScrollReveal className="store-footer-column" delay={110}>
          <div>
            <p className="section-kicker !text-white/50">Social</p>
            <div className="mt-5 flex flex-col gap-3">
              <a
                aria-label="Visit our Instagram profile"
                className="footer-link"
                href={instagramProfileUrl}
                rel="noreferrer"
                target="_blank"
              >
                Instagram
              </a>
              <a
                aria-label="Chat with us on WhatsApp"
                className="footer-link"
                href={whatsappChatUrl}
                rel="noreferrer"
                target="_blank"
              >
                WhatsApp
              </a>
            </div>
          </div>
        </ScrollReveal>
        <ScrollReveal className="store-footer-column" delay={165}>
          <div>
            <p className="section-kicker !text-white/50">Policies</p>
            <div className="mt-5 flex flex-col gap-3">
              <Link className="footer-link" href="/privacy-policy">
                Privacy policy
              </Link>
              <Link className="footer-link" href="/shipping-policy">
                Shipping &amp; delivery
              </Link>
              <Link className="footer-link" href="/returns-refunds">
                Returns &amp; refunds
              </Link>
              <Link className="footer-link" href="/terms-and-conditions">
                Terms &amp; conditions
              </Link>
            </div>
          </div>
        </ScrollReveal>
        <ScrollReveal className="store-footer-column" delay={220}>
          <div>
            <p className="section-kicker !text-white/50">A note</p>
            <p className="mt-5 max-w-xs text-sm leading-7 text-white/65">
              Google ratings are not displayed. Product reviews come from
              completed orders and are published only after approval.
            </p>
          </div>
        </ScrollReveal>
      </div>
      <div className="border-t border-white/15">
        <div className="page-shell flex flex-col gap-2 py-5 text-xs text-white/50 sm:flex-row sm:justify-between">
          <span>© Tulsimalas</span>
          <span>Made for a more mindful everyday</span>
        </div>
      </div>
    </footer>
  );
}
