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
import {
  LanguageSwitcher,
  useStoreLanguage,
} from "@/components/store/language-provider";

export function SiteFooter({ categories }: { categories: StoreCategory[] }) {
  const { t } = useStoreLanguage();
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
        <div className="page-shell mt-3 flex justify-center">
          <LanguageSwitcher />
        </div>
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
          {t("backToTop")} ↑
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
              {t("exploreCopy")}
            </p>
          </div>
        </ScrollReveal>
        <ScrollReveal className="store-footer-column" delay={55}>
          <div>
            <p className="section-kicker !text-white/50">{t("explore")}</p>
            <div className="mt-5 flex flex-col gap-3">
              <Link className="footer-link" href="/about">
                {t("about")}
              </Link>
              <Link className="footer-link" href="/contact">
                {t("contact")}
              </Link>
              <Link className="footer-link" href="/categories">
                {t("allCategories")}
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
            <p className="section-kicker !text-white/50">{t("social")}</p>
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
            <p className="section-kicker !text-white/50">{t("policies")}</p>
            <div className="mt-5 flex flex-col gap-3">
              <Link className="footer-link" href="/privacy-policy">
                {t("privacy")}
              </Link>
              <Link className="footer-link" href="/shipping-policy">
                {t("shipping")}
              </Link>
              <Link className="footer-link" href="/returns-refunds">
                {t("returns")}
              </Link>
              <Link className="footer-link" href="/terms-and-conditions">
                {t("terms")}
              </Link>
            </div>
          </div>
        </ScrollReveal>
      </div>
      <div className="border-t border-white/15">
        <div className="page-shell flex flex-col gap-2 py-5 text-xs text-white/50 sm:flex-row sm:justify-between">
          <span>
            © {new Date().getFullYear()} Tulsimalas. {t("copyright")}
          </span>
          <div className="flex items-center justify-between gap-4 sm:justify-end">
            <LanguageSwitcher className="store-footer__language" />
            <span>{t("footerTagline")}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
