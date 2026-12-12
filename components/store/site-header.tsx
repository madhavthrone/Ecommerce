"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useCart } from "@/components/store/cart-provider";
import { StoreIcon } from "@/components/store/icons";
import { SearchBox } from "@/components/store/search-box";
import { useWishlist } from "@/components/store/wishlist-provider";
import type { StoreCategory } from "@/lib/store-data";
import { authClient } from "@/lib/auth-client";

export function SiteHeader({ categories }: { categories: StoreCategory[] }) {
  const pathname = usePathname();
  const { itemCount, openDrawer } = useCart();
  const { products: wishlistProducts } = useWishlist();
  const [openMenuPath, setOpenMenuPath] = useState<string | null>(null);
  const [headerHidden, setHeaderHidden] = useState(false);
  const [headerScrolled, setHeaderScrolled] = useState(false);
  const cartIconRef = useRef<HTMLSpanElement>(null);
  const previousItemCount = useRef(itemCount);
  const hasMounted = useRef(false);
  const { data: session } = authClient.useSession();
  const isAdmin = session?.user.role === "admin";
  const isHomePage = pathname === "/";
  const visibleCategories = categories.slice(0, 5);
  const menuOpen = openMenuPath === pathname;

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
          CURATED EVERYDAY OBJECTS <span className="mx-2 opacity-50">/</span>
          SAMPLE CATALOGUE
        </span>
        {isAdmin ? (
          <Link className="store-admin-link" href="/admin">
            Admin panel
          </Link>
        ) : null}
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
              Tulsimalas<span className="text-store-accent">.</span>
            </Link>
          </div>
          <nav
            aria-label="Shop categories"
            className="quiet-header__categories"
          >
            {visibleCategories.map((category) => {
              const isActive = pathname === `/category/${category.slug}`;
              return (
                <Link
                  aria-current={isActive ? "page" : undefined}
                  className="quiet-header__category-link"
                  href={`/category/${category.slug}`}
                  key={category.slug}
                >
                  {category.name}
                </Link>
              );
            })}
            <Link
              aria-current={pathname === "/categories" ? "page" : undefined}
              className="quiet-header__category-link quiet-header__all"
              href="/categories"
            >
              All <span aria-hidden="true">+</span>
            </Link>
          </nav>
          <div className="quiet-header__right">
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
            <Link
              href="/profile"
              className="icon-button header-profile-link"
              aria-label="Profile or sign in"
              data-tooltip="Profile"
            >
              <StoreIcon name="user" />
            </Link>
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
                <span className="cart-count" aria-hidden="true">
                  {itemCount}
                </span>
              </span>
              <span className="hidden text-sm sm:inline">Bag</span>
            </button>
          </div>
        </div>
        {!isHomePage ? (
          <nav aria-label="Shop by category" className="category-nav-strip">
            {visibleCategories.map((category) => {
              const isActive = pathname === `/category/${category.slug}`;
              return (
                <Link
                  aria-current={isActive ? "page" : undefined}
                  className="category-nav-strip__link category-nav-strip__category"
                  href={`/category/${category.slug}`}
                  key={category.slug}
                >
                  {category.name}
                </Link>
              );
            })}
            <Link
              aria-current={pathname === "/categories" ? "page" : undefined}
              className="category-nav-strip__link category-nav-strip__all"
              href="/categories"
            >
              Show all categories
            </Link>
          </nav>
        ) : null}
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
            <Link href="/categories" onClick={() => setOpenMenuPath(null)}>
              All categories
            </Link>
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
            {isAdmin ? (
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
