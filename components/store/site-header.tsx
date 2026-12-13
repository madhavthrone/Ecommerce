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
import { getSafeSessionStorage } from "@/lib/browser-storage";

const signInReminderStorageKey = "store-sign-in-reminder-shown";

export function SiteHeader() {
  const pathname = usePathname();
  const { itemCount, openDrawer } = useCart();
  const { products: wishlistProducts } = useWishlist();
  const [openMenuPath, setOpenMenuPath] = useState<string | null>(null);
  const [showSignInReminder, setShowSignInReminder] = useState(false);
  const [headerHidden, setHeaderHidden] = useState(false);
  const [headerScrolled, setHeaderScrolled] = useState(false);
  const cartIconRef = useRef<HTMLSpanElement>(null);
  const previousItemCount = useRef(itemCount);
  const hasMounted = useRef(false);
  const signInReminderShown = useRef(false);
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const sessionUser = session?.user as
    | { role?: string; emailVerified?: boolean }
    | undefined;
  const isVerifiedAdmin = hasVerifiedAdminAccess(sessionUser);
  const menuOpen = openMenuPath === pathname;

  useEffect(() => {
    if (
      sessionPending ||
      session?.user.id ||
      pathname.startsWith("/admin") ||
      ["/profile", "/sign-in", "/sign-up"].includes(pathname) ||
      window.matchMedia("(max-width: 639px)").matches ||
      signInReminderShown.current
    ) {
      return;
    }

    const storage = getSafeSessionStorage();
    try {
      if (storage?.getItem(signInReminderStorageKey) === "shown") {
        signInReminderShown.current = true;
        return;
      }
    } catch {
      // The reminder can still be shown when browser storage is restricted.
    }

    const showTimer = window.setTimeout(() => {
      signInReminderShown.current = true;
      try {
        storage?.setItem(signInReminderStorageKey, "shown");
      } catch {
        // The in-memory guard still prevents repeat reminders on this page.
      }
      setShowSignInReminder(true);
    }, 900);
    const hideTimer = window.setTimeout(
      () => setShowSignInReminder(false),
      2600,
    );

    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(hideTimer);
      setShowSignInReminder(false);
    };
  }, [pathname, session?.user.id, sessionPending]);

  function dismissSignInReminder() {
    signInReminderShown.current = true;
    setShowSignInReminder(false);
    try {
      getSafeSessionStorage()?.setItem(signInReminderStorageKey, "shown");
    } catch {
      // The in-memory guard still prevents repeat reminders on this page.
    }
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
        <span>
          JAPA MALAS <span className="mx-2 opacity-50">/</span>
          SAMPLE CATALOGUE
        </span>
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
              aria-label={menuOpen ? "Close navigation" : "Open navigation"}
              data-tooltip={menuOpen ? "Close navigation" : "Open navigation"}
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
                Admin panel
              </Link>
            ) : null}
            <div className="quiet-header__desktop-search">
              <SearchBox />
            </div>
            <div className="quiet-header__mobile-search">
              <SearchBox mobile />
            </div>
            <Link
              href="/wishlist"
              className="icon-button"
              aria-label={`Wishlist, ${wishlistProducts.length} saved products`}
              data-tooltip="Wishlist"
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
                data-tooltip="Profile"
              >
                <StoreIcon name="user" />
              </Link>
              {showSignInReminder ? (
                <div
                  className="header-sign-in-reminder"
                  role="status"
                  aria-live="polite"
                  aria-atomic="true"
                >
                  <Link
                    href={`/sign-in?next=${encodeURIComponent(pathname)}`}
                    onClick={dismissSignInReminder}
                  >
                    Sign in to view your account and orders
                  </Link>
                  <button
                    type="button"
                    aria-label="Dismiss sign-in reminder"
                    onClick={dismissSignInReminder}
                  >
                    ×
                  </button>
                </div>
              ) : null}
            </div>
            <button
              type="button"
              className="icon-button gap-2"
              aria-label={`Open shopping bag, ${itemCount} items`}
              data-tooltip="Shopping bag"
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
              <span className="hidden text-sm sm:inline">Bag</span>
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
              Close
            </button>
            <Link href="/search" onClick={() => setOpenMenuPath(null)}>
              Search products
            </Link>
            <Link href="/wishlist" onClick={() => setOpenMenuPath(null)}>
              Wishlist
              {wishlistProducts.length > 0
                ? ` (${wishlistProducts.length})`
                : ""}
            </Link>
            <Link href="/profile" onClick={() => setOpenMenuPath(null)}>
              Profile / sign in
            </Link>
            {isVerifiedAdmin ? (
              <Link href="/admin" onClick={() => setOpenMenuPath(null)}>
                Admin panel
              </Link>
            ) : null}
          </nav>
        )}
      </header>
    </>
  );
}
