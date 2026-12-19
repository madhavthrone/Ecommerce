"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BrandLogo } from "@/components/store/brand-logo";
import { useCart } from "@/components/store/cart-provider";
import { StoreIcon } from "@/components/store/icons";
import { SearchBox } from "@/components/store/search-box";
import { useWishlist } from "@/components/store/wishlist-provider";
import { authClient } from "@/lib/auth-client";
import { hasVerifiedAdminAccess } from "@/lib/admin-header-access";
import type { StoreCategory } from "@/lib/store-data";
import { formatPrice } from "@/lib/store-data";
import {
  LanguageSwitcher,
  useStoreLanguage,
} from "@/components/store/language-provider";

const signInReminderIntervalMs = 120_000;
const signInReminderDurationMs = 7_000;

export function SiteHeader({
  categories,
  codEnabled,
  freeShippingThresholdPaise,
}: {
  categories: StoreCategory[];
  codEnabled: boolean;
  freeShippingThresholdPaise: number;
}) {
  const { t } = useStoreLanguage();
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  const { itemCount, openDrawer } = useCart();
  const { products: wishlistProducts } = useWishlist();
  const [openMenuPath, setOpenMenuPath] = useState<string | null>(null);
  const [showSignInReminder, setShowSignInReminder] = useState(false);
  const [headerHidden, setHeaderHidden] = useState(false);
  const [headerScrolled, setHeaderScrolled] = useState(false);
  const [announcementText, setAnnouncementText] = useState("Tulsimalas");
  const cartIconRef = useRef<HTMLSpanElement>(null);
  const previousItemCount = useRef(itemCount);
  const hasMounted = useRef(false);
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const sessionUser = session?.user as
    | { role?: string; emailVerified?: boolean }
    | undefined;
  const isVerifiedAdmin = hasVerifiedAdminAccess(sessionUser);
  const menuOpen = openMenuPath === pathname;
  const canShowSignInReminder =
    !sessionPending &&
    !session?.user.id &&
    !pathname.startsWith("/admin") &&
    !["/profile", "/sign-in", "/sign-up"].includes(pathname);
  useEffect(() => {
    const offerMessage = `Free delivery on prepaid orders from ${formatPrice(freeShippingThresholdPaise)}`;
    const announcementMessages = [
      "Tulsimalas",
      offerMessage,
      "Pan India Delivery",
      ...(codEnabled ? [t("codAvailable")] : []),
    ];
    let timer = 0;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      timer = window.setTimeout(
        () => setAnnouncementText(`${offerMessage} · Pan India Delivery`),
        0,
      );
      return () => window.clearTimeout(timer);
    }

    let messageIndex = 0;
    let characterIndex = 0;
    let deleting = false;
    const write = () => {
      const message = announcementMessages[messageIndex];
      characterIndex += deleting ? -1 : 1;
      setAnnouncementText(message.slice(0, characterIndex));
      if (characterIndex >= message.length) {
        deleting = true;
        timer = window.setTimeout(write, 1500);
      } else if (characterIndex <= 0) {
        deleting = false;
        messageIndex = (messageIndex + 1) % announcementMessages.length;
        timer = window.setTimeout(write, 300);
      } else {
        timer = window.setTimeout(write, deleting ? 42 : 78);
      }
    };
    timer = window.setTimeout(write, 180);
    return () => window.clearTimeout(timer);
  }, [codEnabled, freeShippingThresholdPaise, t]);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    if (sessionPending || session?.user.id) return;

    let hideTimer: number | undefined;
    const showReminder = () => {
      const currentPath = pathnameRef.current;
      if (
        currentPath.startsWith("/admin") ||
        ["/profile", "/sign-in", "/sign-up"].includes(currentPath)
      ) {
        return;
      }

      setShowSignInReminder(true);
      if (hideTimer !== undefined) window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(
        () => setShowSignInReminder(false),
        signInReminderDurationMs,
      );
    };
    const initialTimer = window.setTimeout(showReminder, 900);
    const intervalTimer = window.setInterval(
      showReminder,
      signInReminderIntervalMs,
    );

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalTimer);
      if (hideTimer !== undefined) window.clearTimeout(hideTimer);
    };
  }, [session?.user.id, sessionPending]);

  function dismissSignInReminder() {
    setShowSignInReminder(false);
  }

  useEffect(() => {
    let previousScrollY = window.scrollY;

    const updateHeaderVisibility = () => {
      const currentScrollY = window.scrollY;
      setHeaderScrolled(currentScrollY > 24);

      if (menuOpen) {
        setHeaderHidden(false);
        previousScrollY = currentScrollY;
        return;
      }

      const distance = currentScrollY - previousScrollY;
      if (currentScrollY < 24) {
        setHeaderHidden(false);
      } else if (distance > 8) {
        setHeaderHidden(true);
      } else if (distance < -6) {
        setHeaderHidden(false);
      }

      previousScrollY = currentScrollY;
    };

    updateHeaderVisibility();
    window.addEventListener("scroll", updateHeaderVisibility, {
      passive: true,
    });
    return () => window.removeEventListener("scroll", updateHeaderVisibility);
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenMenuPath(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [menuOpen]);

  useEffect(() => {
    if (!hasMounted.current) {
      hasMounted.current = true;
      previousItemCount.current = itemCount;
      return;
    }

    const increased = itemCount > previousItemCount.current;
    previousItemCount.current = itemCount;
    const cartIcon = cartIconRef.current;
    if (!increased || !cartIcon) return;

    cartIcon.classList.remove("is-bumped");
    void cartIcon.offsetWidth;
    cartIcon.classList.add("is-bumped");
    const timeout = window.setTimeout(
      () => cartIcon.classList.remove("is-bumped"),
      600,
    );
    return () => window.clearTimeout(timeout);
  }, [itemCount]);

  if (pathname.startsWith("/admin")) return null;

  return (
    <>
      <div className="store-announcement">
        <div aria-label="Store information" className="store-announcement__marquee">
          <span aria-live="polite" className="store-announcement__typewriter">
            {announcementText}<span aria-hidden="true" className="store-announcement__caret" />
          </span>
        </div>
      </div>
      <header
        className={`site-header-glass sticky top-0 z-30${headerHidden ? " site-header-glass--hidden" : ""}${menuOpen ? " site-header-glass--menu-open" : ""}`}
        data-scrolled={headerScrolled ? "true" : "false"}
      >
        <div className="quiet-header__main page-shell">
          <div className="quiet-header__left">
            <button
              type="button"
              className="quiet-header__menu icon-button"
              aria-label={menuOpen ? t("closeNavigation") : t("openNavigation")}
              data-tooltip={menuOpen ? t("closeNavigation") : t("openNavigation")}
              aria-expanded={menuOpen}
              onClick={() =>
                setOpenMenuPath((openPath) =>
                  openPath === pathname ? null : pathname,
                )
              }
            >
              <StoreIcon name={menuOpen ? "close" : "menu"} />
            </button>

            <Link
              href="/"
              className="quiet-header__brand"
              aria-label="Tulsimalas home"
            >
              <BrandLogo alt="" className="quiet-header__brand-image" />
            </Link>
          </div>
          <div className="quiet-header__right">
            {isVerifiedAdmin ? (
              <Link className="quiet-header__admin-link" href="/admin">
                {t("adminPanel")}
              </Link>
            ) : null}
            <LanguageSwitcher className="quiet-header__language" />
            <div className="quiet-header__desktop-search">
              <SearchBox />
            </div>
            <div className="quiet-header__mobile-search">
              <SearchBox mobile />
            </div>
            <Link
              href="/wishlist"
              className="icon-button"
              aria-label={`${t("wishlist")}, ${wishlistProducts.length} saved products`}
              data-tooltip={t("wishlist")}
            >
              <StoreIcon name="heart" />
              {wishlistProducts.length > 0 ? (
                <span className="wishlist-count" aria-hidden="true">
                  {wishlistProducts.length}
                </span>
              ) : null}
              <span className="sr-only">Wishlist</span>
            </Link>
            <div className="header-profile-reminder">
              <Link
                href="/profile"
                className="icon-button header-profile-link"
                aria-label="Profile or sign in"
                data-tooltip={t("profile")}
              >
                <StoreIcon name="user" />
              </Link>
              {showSignInReminder && canShowSignInReminder ? (
                <div
                  className="header-sign-in-reminder"
                  role="status"
                  aria-live="polite"
                  aria-atomic="true"
                >
                  <span className="header-sign-in-reminder__message">
                    {t("signInReminder")}
                  </span>
                  <Link
                    className="header-sign-in-reminder__action"
                    href={`/sign-in?next=${encodeURIComponent(pathname)}`}
                    onClick={dismissSignInReminder}
                  >
                    {t("signIn")}
                  </Link>
                  <button
                    type="button"
                    className="header-sign-in-reminder__close"
                    aria-label={t("signInReminderDismiss")}
                    onClick={dismissSignInReminder}
                  >×</button>
                </div>
              ) : null}
            </div>
            <button
              type="button"
              className="icon-button gap-2"
              aria-label={`Open ${t("bag").toLowerCase()}, ${itemCount} items`}
              data-tooltip={t("bag")}
              aria-haspopup="dialog"
              onClick={openDrawer}
            >
              <span className="cart-icon" ref={cartIconRef}>
                <StoreIcon name="bag" />
                {itemCount > 0 ? (
                  <span className="cart-count" aria-hidden="true">
                    {itemCount}
                  </span>
                ) : null}
              </span>
              <span className="hidden text-sm sm:inline">{t("bag")}</span>
            </button>
          </div>
        </div>
        {menuOpen && (
          <nav aria-label="Mobile navigation" className="mobile-nav">
            <button
              className="mobile-nav__close"
              onClick={() => setOpenMenuPath(null)}
              type="button"
            >
              <StoreIcon name="close" size={18} />
              {t("close")}
            </button>
            <Link href="/search" onClick={() => setOpenMenuPath(null)}>
              {t("searchProducts")}
            </Link>
            <details className="store-category-menu">
              <summary>{t("categories")}</summary>
              <div className="store-category-menu__items">
                {categories.map((category) => (
                  <Link
                    href={`/category/${encodeURIComponent(category.slug)}`}
                    key={category.slug}
                    onClick={() => setOpenMenuPath(null)}
                  >
                    {category.name}
                  </Link>
                ))}
              </div>
            </details>
            <div className="mobile-nav__language">
              <span>{t("languageLabel")}</span>
              <LanguageSwitcher />
            </div>
          </nav>
        )}
      </header>
    </>
  );
}
