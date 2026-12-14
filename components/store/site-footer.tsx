"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandLogo } from "@/components/store/brand-logo";
import { ScrollReveal } from "@/components/store/scroll-reveal";
import type { StoreCategory } from "@/lib/store-data";
import {
  instagramProfileUrl,
  storePhoneNumber,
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
        <p className="mt-3 text-center text-xs text-store-muted">
          © {new Date().getFullYear()} Tulsimalas. All rights reserved.
        </p>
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
          <BrandLogo
            alt=""
            className="store-footer__wordmark-image brand-logo--inverse"
          />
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
              aria-label="Tulsimalas home"
              className="store-footer__brand"
            >
              <BrandLogo
                alt=""
                className="store-footer__brand-image brand-logo--inverse"
              />
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-7 text-white/65">
              Explore our japa mala collection, review product details, and
              find a piece that suits your daily practice.
            </p>
          </div>
        </ScrollReveal>
        <ScrollReveal className="store-footer-column" delay={55}>
          <div>
            <p className="section-kicker !text-white/50">Explore</p>
            <div className="mt-5 flex flex-col gap-3">
              <Link className="footer-link" href="/about">
                About
              </Link>
              <Link className="footer-link" href="/contact">
                Contact
              </Link>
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
              {whatsappChatUrl ? (
                <a
                  aria-label="Chat with us on WhatsApp"
                  className="footer-link"
                  href={whatsappChatUrl}
                  rel="noreferrer"
                  target="_blank"
                >
                  WhatsApp
                </a>
              ) : null}
              {storePhoneNumber ? (
                <a
                  aria-label={`Call ${storePhoneNumber}`}
                  className="footer-link"
                  href={`tel:${storePhoneNumber}`}
                >
                  Call {storePhoneNumber}
                </a>
              ) : null}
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
      </div>
      <div className="border-t border-white/15">
        <div className="page-shell flex flex-col gap-2 py-5 text-xs text-white/50 sm:flex-row sm:justify-between">
          <span>
            © {new Date().getFullYear()} Tulsimalas. All rights reserved.
          </span>
          <span>Made for a more mindful everyday</span>
        </div>
      </div>
    </footer>
  );
}
