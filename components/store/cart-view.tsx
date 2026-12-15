"use client";

import { Button } from "@astryxdesign/core/Button";
import { useEffect, useRef, useState } from "react";
import {
  MAX_CART_LINE_QUANTITY,
  useCart,
} from "@/components/store/cart-provider";
import { CartEmptyState } from "@/components/store/cart-empty-state";
import { CartItemRow } from "@/components/store/cart-item-row";
import { CartRecommendations } from "@/components/store/cart-recommendations";
import { ReceiptSummary } from "@/components/store/cart-receipt";
import { CheckoutProgress } from "@/components/store/checkout-progress";
import { fetchWithRetry } from "@/lib/fetch-client";
import {
  formatPrice,
  formatCategoryDisplayName,
  getProductBySlug,
  products as sampleProducts,
  type StoreProduct,
} from "@/lib/store-data";

type CartImageTransition = {
  productId: string;
  left: number;
  top: number;
  width: number;
  height: number;
};

export function CartView() {
  const { items, itemCount, addItem, addedMessage, setQuantity, removeItem } =
    useCart();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const rowRefs = useRef(new Map<string, HTMLElement>());
  const summaryToggleRef = useRef<HTMLButtonElement>(null);
  const summaryCloseRef = useRef<HTMLButtonElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  const undoTimer = useRef<number | null>(null);
  const [removedItem, setRemovedItem] = useState<{
    product: StoreProduct;
    quantity: number;
  } | null>(null);
  const [mobileSummaryOpen, setMobileSummaryOpen] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [resolution, setResolution] = useState<{
    key: string;
    products: Record<string, StoreProduct | null>;
    error: string;
    unavailableIds: string[];
    retryableIds: string[];
  }>({
    key: "",
    products: {},
    error: "",
    unavailableIds: [],
    retryableIds: [],
  });
  const [loadAttempt, setLoadAttempt] = useState(0);
  const itemsKey = JSON.stringify(
    items.map((item) => [item.productId, item.productSlug]),
  );
  const resolutionKey = `${itemsKey}:${loadAttempt}`;

  useEffect(() => {
    const controller = new AbortController();
    const productIdentities = JSON.parse(itemsKey) as Array<
      [string, string | undefined]
    >;

    async function resolveCartProducts() {
      const results = await Promise.all(
        productIdentities.map(async ([productId, productSlug]) => {
          const legacySlug =
            productSlug ??
            sampleProducts.find((product) => product.id === productId)?.slug;
          if (!legacySlug) {
            return {
              id: productId,
              product: null,
              error: "An item in your bag could not be identified.",
              status: "unavailable" as const,
            };
          }

          try {
            const response = await fetchWithRetry(
              `/api/products/${encodeURIComponent(legacySlug)}`,
              { cache: "no-store", signal: controller.signal },
            );
            if (response.status === 503) {
              const sampleProduct = getProductBySlug(legacySlug);
              return sampleProduct
                ? {
                    id: productId,
                    product: sampleProduct,
                    error: "",
                    status: "ok" as const,
                  }
                : {
                    id: productId,
                    product: null,
                    error: "Could not load the latest product details.",
                    status: "error" as const,
                  };
            }
            if (response.status === 404) {
              return {
                id: productId,
                product: null,
                error: "A product in your bag is no longer available.",
                status: "unavailable" as const,
              };
            }
            if (!response.ok) {
              throw new Error("Could not load the latest product details.");
            }

            const data = (await response.json()) as {
              product: {
                id: string;
                sku: string;
                name: string;
                slug: string;
                description: string;
                pricePaise: number;
                compareAtPricePaise: number | null;
                stock: number;
                featured: boolean;
                category: { name: string; slug: string };
                images: { url: string; altText: string }[];
              };
            };
            const firstImage = data.product.images[0];
            const product: StoreProduct = {
              id: data.product.id,
              sku: data.product.sku,
              name: data.product.name,
              slug: data.product.slug,
              categorySlug: data.product.category.slug,
              categoryName: formatCategoryDisplayName(data.product.category.name),
              description: data.product.description,
              pricePaise: data.product.pricePaise,
              compareAtPricePaise:
                data.product.compareAtPricePaise ?? undefined,
              stock: data.product.stock,
              image:
                firstImage?.url ??
                getProductBySlug(data.product.slug)?.image ??
                "/products/bead-object.svg",
              imageAlt:
                firstImage?.altText ??
                `${data.product.category.name} product image`,
              images: data.product.images,
              featured: data.product.featured,
            };
            return {
              id: productId,
              product,
              error: "",
              status: "ok" as const,
            };
          } catch (reason) {
            return {
              id: productId,
              product: null,
              error:
                reason instanceof Error
                  ? reason.message
                  : "Could not load the latest product details.",
              status: "error" as const,
            };
          }
        }),
      );

      if (!controller.signal.aborted) {
        setResolution({
          key: resolutionKey,
          products: Object.fromEntries(
            results.map(({ id, product }) => [id, product]),
          ),
          error: results.find((result) => result.error)?.error ?? "",
          unavailableIds: results
            .filter((result) => result.status === "unavailable")
            .map((result) => result.id),
          retryableIds: results
            .filter((result) => result.status === "error")
            .map((result) => result.id),
        });
      }
    }

    void resolveCartProducts();
    return () => controller.abort();
  }, [itemsKey, loadAttempt, resolutionKey]);

  const productsById =
    resolution.key === resolutionKey ? resolution.products : {};
  const unavailableIds =
    resolution.key === resolutionKey ? resolution.unavailableIds : [];
  const retryableIds =
    resolution.key === resolutionKey ? resolution.retryableIds : [];
  const loadError = resolution.key === resolutionKey ? resolution.error : "";

  const cartItems = items.flatMap((line) => {
    const product = productsById[line.productId];
    return product
      ? [
          {
            cartProductId: line.productId,
            product,
            quantity: line.quantity,
          },
        ]
      : [];
  });
  const unresolved = items.some(
    (line) => !Object.hasOwn(productsById, line.productId),
  );
  const unavailableItems = items.filter((line) =>
    unavailableIds.includes(line.productId),
  );
  const hasRetryableItems = retryableIds.length > 0;
  const hasStockIssues = cartItems.some(
    ({ product, quantity }) => product.stock < 1 || quantity > product.stock,
  );
  const subtotalPaise = cartItems.reduce(
    (total, line) => total + line.product.pricePaise * line.quantity,
    0,
  );

  useEffect(() => {
    if (
      unresolved ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      try {
        window.sessionStorage.removeItem("morrow-cart-image-transition");
      } catch {
        // A regular row fade is the fallback when session storage is unavailable.
      }
      return;
    }

    let transition: CartImageTransition | null = null;
    try {
      const stored = window.sessionStorage.getItem(
        "morrow-cart-image-transition",
      );
      if (stored) transition = JSON.parse(stored) as CartImageTransition;
      window.sessionStorage.removeItem("morrow-cart-image-transition");
    } catch {
      return;
    }
    if (
      !transition ||
      !cartItems.some((line) => line.cartProductId === transition?.productId)
    ) {
      return;
    }

    const target = Array.from(
      document.querySelectorAll<HTMLElement>(
        ".cart-row__image[data-cart-image-id]",
      ),
    ).find((element) => element.dataset.cartImageId === transition?.productId);
    const image = target?.querySelector("img");
    const rect = target?.getBoundingClientRect();
    if (!image || !rect || rect.width <= 0 || rect.height <= 0) return;

    const overlay = image.cloneNode(true) as HTMLImageElement;
    overlay.setAttribute("aria-hidden", "true");
    Object.assign(overlay.style, {
      position: "fixed",
      zIndex: "120",
      top: `${rect.top}px`,
      left: `${rect.left}px`,
      width: `${rect.width}px`,
      height: `${rect.height}px`,
      maxWidth: "none",
      pointerEvents: "none",
      objectFit: "cover",
      borderRadius: "10px",
      transformOrigin: "top left",
      willChange: "transform",
    });
    document.body.append(overlay);
    const offsetX = transition.left - rect.left;
    const offsetY = transition.top - rect.top;
    const scaleX = transition.width / rect.width;
    const scaleY = transition.height / rect.height;
    const animation = overlay.animate(
      [
        {
          transform: `translate(${offsetX}px, ${offsetY}px) scale(${scaleX}, ${scaleY})`,
        },
        { transform: "translate(0, 0) scale(1, 1)" },
      ],
      { duration: 480, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" },
    );
    void animation.finished.then(
      () => overlay.remove(),
      () => overlay.remove(),
    );
  }, [cartItems, unresolved]);

  useEffect(
    () => () => {
      if (undoTimer.current !== null) window.clearTimeout(undoTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (!mobileSummaryOpen) return;
    restoreFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : summaryToggleRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    summaryCloseRef.current?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileSummaryOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const panel = document.querySelector<HTMLElement>(
        ".cart-mobile-sheet__panel",
      );
      if (!panel) return;
      const focusable = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );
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
      if (restoreFocusRef.current?.isConnected) restoreFocusRef.current.focus();
    };
  }, [mobileSummaryOpen]);

  function handleRemove(
    productId: string,
    product: StoreProduct,
    quantity: number,
  ) {
    const index = cartItems.findIndex(
      (line) => line.cartProductId === productId,
    );
    const focusTarget =
      cartItems[index + 1]?.cartProductId ??
      cartItems[index - 1]?.cartProductId ??
      null;
    removeItem(productId);
    setRemovedItem({ product, quantity });
    setAnnouncement(`${product.name} removed from your bag.`);
    if (undoTimer.current !== null) window.clearTimeout(undoTimer.current);
    undoTimer.current = window.setTimeout(() => {
      setRemovedItem(null);
      undoTimer.current = null;
    }, 5000);
    window.requestAnimationFrame(() => {
      const target = focusTarget ? rowRefs.current.get(focusTarget) : null;
      const emptyHeading =
        document.querySelector<HTMLElement>(".cart-empty > h1");
      (target ?? titleRef.current ?? emptyHeading)?.focus();
    });
  }

  function handleUndo() {
    if (!removedItem) return;
    const restored = addItem(removedItem.product, removedItem.quantity, {
      openDrawer: false,
    });
    if (!restored) return;
    if (undoTimer.current !== null) window.clearTimeout(undoTimer.current);
    undoTimer.current = null;
    setAnnouncement(`${removedItem.product.name} restored to your bag.`);
    setRemovedItem(null);
    window.requestAnimationFrame(() => {
      rowRefs.current.get(removedItem.product.id)?.focus();
    });
  }

  if (unresolved && items.length > 0) {
    return (
      <main className="page-shell min-h-[55vh] py-16 md:py-24">
        <div aria-busy="true" className="empty-state mx-auto max-w-2xl">
          <p className="section-kicker">Your bag</p>
          <h1 className="mt-4 text-3xl font-medium tracking-[-0.05em]">
            Checking your items
          </h1>
          <p className="mt-3 text-sm leading-7 text-store-muted" role="status">
            Loading the latest product and availability details.
          </p>
        </div>
      </main>
    );
  }

  if (cartItems.length === 0) {
    return (
      <main className="cart-page page-shell">
        {items.length > 0 ? (
          <div className="cart-attention">
            <p className="section-kicker">Your bag</p>
            <h1>Some items need attention.</h1>
            <p role="status">
              {loadError || "Items need attention before checkout."}
            </p>
            {unavailableItems.length ? (
              <ul className="cart-unavailable-list">
                {unavailableItems.map((line) => (
                  <li key={line.productId}>
                    <span>{line.preview?.name ?? "Unavailable product"}</span>
                    <button
                      className="admin-text-link"
                      onClick={() => removeItem(line.productId)}
                      type="button"
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            {hasRetryableItems ? (
              <button
                className="admin-text-link mt-4"
                onClick={() => setLoadAttempt((attempt) => attempt + 1)}
                type="button"
              >
                Try again
              </button>
            ) : null}
          </div>
        ) : (
          <CartEmptyState />
        )}
        {removedItem ? (
          <div className="cart-undo" role="status">
            <span>Removed {removedItem.product.name}.</span>
            <button onClick={handleUndo} type="button">
              Undo
            </button>
          </div>
        ) : null}
      </main>
    );
  }

  return (
    <main className="cart-page page-shell">
      <div className="cart-page__header">
        <p className="section-kicker">Your selection</p>
        <h1 className="cart-page__title" ref={titleRef} tabIndex={-1}>
          <span>Your bag</span>
          <span
            aria-label={`${itemCount} items`}
            className="cart-page__count"
            key={itemCount}
          >
            {itemCount}
          </span>
        </h1>
        <CheckoutProgress currentStep="bag" />
      </div>
      <p className="sr-only" aria-live="polite" role="status">
        {announcement}
      </p>
      {loadError ? (
        <p className="account-message mt-5" role="status">
          {loadError}
        </p>
      ) : null}
      {hasRetryableItems ? (
        <button
          className="admin-text-link mt-3"
          onClick={() => setLoadAttempt((attempt) => attempt + 1)}
          type="button"
        >
          Retry loading items
        </button>
      ) : null}
      {unavailableItems.length ? (
        <ul className="cart-unavailable-list">
          {unavailableItems.map((line) => (
            <li key={line.productId}>
              <span>
                {line.preview?.name ?? "An item"} is no longer available.
              </span>
              <button
                className="admin-text-link"
                onClick={() => removeItem(line.productId)}
                type="button"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="cart-layout">
        <section aria-label="Items in your bag" className="cart-items">
          {cartItems.map(({ cartProductId, product, quantity }, index) => {
            const maxAllowed = Math.min(product.stock, MAX_CART_LINE_QUANTITY);
            const exceedsStock = product.stock > 0 && quantity > product.stock;
            return (
              <CartItemRow
                cartProductId={cartProductId}
                delay={Math.min(index * 60, 360)}
                exceedsStock={exceedsStock}
                highlighted={addedMessage.startsWith(
                  `${product.name} added to your bag`,
                )}
                key={cartProductId}
                maxAllowed={maxAllowed}
                onLimit={() =>
                  setAnnouncement(
                    product.stock < MAX_CART_LINE_QUANTITY
                      ? `Only ${product.stock} left in stock for ${product.name}.`
                      : `You can add up to ${MAX_CART_LINE_QUANTITY} of ${product.name} per order.`,
                  )
                }
                onQuantityChange={(nextQuantity) => {
                  setQuantity(cartProductId, nextQuantity);
                  setAnnouncement(
                    `Quantity updated to ${nextQuantity}, total ${formatPrice(product.pricePaise * nextQuantity).replace(/^₹\s*/, "")} rupees.`,
                  );
                }}
                onRemove={() => handleRemove(cartProductId, product, quantity)}
                product={product}
                quantity={quantity}
                rowRef={(node) => {
                  if (node) rowRefs.current.set(cartProductId, node);
                  else rowRefs.current.delete(cartProductId);
                }}
              />
            );
          })}
        </section>
        <aside aria-label="Order summary" className="cart-desktop-receipt">
          <ReceiptSummary
            hasStockIssues={hasStockIssues}
            subtotalPaise={subtotalPaise}
          />
        </aside>
      </div>
      <CartRecommendations
        excludeIds={new Set(cartItems.map((line) => line.product.id))}
        onAdd={(product) => {
          const added = addItem(product, 1, { openDrawer: false });
          if (added) {
            setAnnouncement(`${product.name} added to your bag.`);
          }
        }}
      />
      {removedItem ? (
        <div className="cart-undo" role="status">
          <span>Removed {removedItem.product.name}.</span>
          <button onClick={handleUndo} type="button">
            Undo
          </button>
        </div>
      ) : null}
      <div className="cart-mobile-bar">
        <button
          aria-controls="cart-mobile-receipt"
          aria-expanded={mobileSummaryOpen}
          className="cart-mobile-bar__summary"
          onClick={() => setMobileSummaryOpen((open) => !open)}
          ref={summaryToggleRef}
          type="button"
        >
          <span>Items subtotal</span>
          <strong>{formatPrice(subtotalPaise)}</strong>
        </button>
        <Button
          label="Checkout"
          variant="primary"
          href="/checkout"
          isDisabled={hasStockIssues}
        />
      </div>
      {mobileSummaryOpen ? (
        <div
          className="cart-mobile-sheet"
          onClick={() => setMobileSummaryOpen(false)}
          role="presentation"
        >
          <section
            aria-modal="true"
            aria-label="Order summary"
            className="cart-mobile-sheet__panel"
            id="cart-mobile-receipt"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
          >
            <button
              aria-label="Close order summary"
              className="cart-mobile-sheet__close"
              onClick={() => setMobileSummaryOpen(false)}
              onPointerDown={(event) => {
                event.currentTarget.dataset.dragStartY = String(event.clientY);
              }}
              onPointerUp={(event) => {
                const startY = Number(event.currentTarget.dataset.dragStartY);
                delete event.currentTarget.dataset.dragStartY;
                if (Number.isFinite(startY) && event.clientY - startY > 64) {
                  setMobileSummaryOpen(false);
                }
              }}
              onPointerCancel={(event) => {
                delete event.currentTarget.dataset.dragStartY;
              }}
              ref={summaryCloseRef}
              type="button"
            >
              <span aria-hidden="true" />
              Close
            </button>
            <ReceiptSummary
              hasStockIssues={hasStockIssues}
              subtotalPaise={subtotalPaise}
            />
          </section>
        </div>
      ) : null}
    </main>
  );
}
