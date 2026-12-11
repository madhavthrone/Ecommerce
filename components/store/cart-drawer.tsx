"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { useCart } from "@/components/store/cart-provider";
import { StoreIcon } from "@/components/store/icons";
import { ShippingProgress } from "@/components/store/shipping-progress";
import { StoreImage } from "@/components/store/store-image";
import {
  getProductBySku,
  getProductBySlug,
  getProductHref,
} from "@/lib/store-data";

export function CartDrawer() {
  const {
    items,
    itemCount,
    drawerOpen,
    drawerClosing,
    closeDrawer,
    removeItem,
    addedMessage,
  } = useCart();
  const dialogRef = useRef<HTMLElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  function handleViewBagClick() {
    const firstItem = items[0];
    if (
      firstItem &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      const drawerImage = Array.from(
        document.querySelectorAll<HTMLElement>(
          ".cart-drawer__image[data-cart-image-id]",
        ),
      ).find((element) => element.dataset.cartImageId === firstItem.productId);
      const image = drawerImage?.querySelector("img");
      const rect = image?.getBoundingClientRect();
      if (rect && rect.width > 0 && rect.height > 0) {
        try {
          window.sessionStorage.setItem(
            "morrow-cart-image-transition",
            JSON.stringify({
              productId: firstItem.productId,
              left: rect.left,
              top: rect.top,
              width: rect.width,
              height: rect.height,
            }),
          );
        } catch {
          // The cart route still provides its regular staggered fade.
        }
      }
    }
    closeDrawer();
  }

  useEffect(() => {
    if (!drawerOpen) return;
    const previousFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    closeButton.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        closeDrawer();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.offsetParent !== null);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
      if (previousFocused && previousFocused.isConnected) {
        previousFocused.focus();
      }
    };
  }, [closeDrawer, drawerOpen]);

  if (!drawerOpen) return null;

  return (
    <div
      className={`cart-drawer-backdrop${drawerClosing ? " is-closing" : ""}`}
      onClick={closeDrawer}
      role="presentation"
    >
      <aside
        aria-label="Shopping bag"
        aria-modal="true"
        className="cart-drawer"
        data-lenis-prevent
        onClick={(event) => event.stopPropagation()}
        ref={dialogRef}
        role="dialog"
      >
        <div className="cart-drawer__header">
          <div>
            <p className="section-kicker">Your selection</p>
            <h2 className="mt-1 text-xl font-medium">
              Bag <span className="text-store-muted">({itemCount})</span>
            </h2>
          </div>
          {addedMessage ? (
            <p
              aria-live="polite"
              className="cart-drawer__confirmation"
              role="status"
            >
              <span aria-hidden="true">✦</span>
              {addedMessage}
              <span aria-hidden="true">✦</span>
            </p>
          ) : null}
          <button
            aria-label="Close shopping bag"
            className="icon-button"
            data-tooltip="Close shopping bag"
            onClick={closeDrawer}
            ref={closeButton}
            type="button"
          >
            <StoreIcon name="close" />
          </button>
        </div>
        {items.length ? (
          <>
            <ul className="cart-drawer__items">
              {items.map((item) => {
                const fallback =
                  (item.productSku && getProductBySku(item.productSku)) ||
                  (item.productSlug
                    ? getProductBySlug(item.productSlug)
                    : undefined);
                const name = item.preview?.name ?? fallback?.name;
                const image = item.preview?.image ?? fallback?.image;
                const slug = item.productSlug ?? fallback?.slug;
                const href = item.productSku
                  ? `/product/${encodeURIComponent(item.productSku)}`
                  : fallback
                    ? getProductHref(fallback)
                    : slug
                      ? `/${encodeURIComponent(slug)}`
                      : undefined;
                return (
                  <li className="cart-drawer__item" key={item.productId}>
                    <div
                      className="cart-drawer__image"
                      data-cart-image-id={item.productId}
                    >
                      {image ? (
                        <StoreImage alt="" fill sizes="64px" src={image} />
                      ) : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-store-muted">
                        {item.preview?.categoryName ??
                          fallback?.categoryName ??
                          "Bag item"}
                      </p>
                      {href ? (
                        <Link
                          className="mt-1 inline-block text-sm text-store-ink no-underline hover:underline"
                          href={href}
                          onClick={closeDrawer}
                        >
                          {name ?? "View item"}
                        </Link>
                      ) : (
                        <p className="mt-1 text-sm">
                          {name ?? "Product details unavailable"}
                        </p>
                      )}
                      <p className="mt-1 text-xs text-store-muted">
                        Quantity: {item.quantity}
                      </p>
                    </div>
                    <button
                      aria-label={`Remove ${name ?? "item"} from bag`}
                      className="cart-drawer__remove"
                      onClick={() => removeItem(item.productId)}
                      type="button"
                    >
                      <StoreIcon name="remove" size={16} />
                    </button>
                  </li>
                );
              })}
            </ul>
            <ShippingProgress lines={items} />
            <p className="cart-drawer__note">
              Current prices and availability are confirmed in your bag.
            </p>
            <Link
              className="account-primary-link cart-drawer__view"
              href="/cart"
              onClick={handleViewBagClick}
            >
              View bag
            </Link>
          </>
        ) : (
          <p className="mt-8 text-sm leading-6 text-store-muted">
            Your bag is empty. Browse the collection to find a place to start.
          </p>
        )}
      </aside>
    </div>
  );
}
