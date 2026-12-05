"use client";

import { Button } from "@astryxdesign/core/Button";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  MAX_CART_LINE_QUANTITY,
  useCart,
} from "@/components/store/cart-provider";
import { CheckoutProgress } from "@/components/store/checkout-progress";
import { StoreIcon } from "@/components/store/icons";
import { ShippingProgress } from "@/components/store/shipping-progress";
import { StoreImage } from "@/components/store/store-image";
import { fetchWithRetry } from "@/lib/fetch-client";
import {
  formatPrice,
  getProductBySlug,
  getProductHref,
  products as sampleProducts,
  type StoreProduct,
} from "@/lib/store-data";

export function CartView() {
  const { items, setQuantity, removeItem } = useCart();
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
            sampleProducts.find((product) => product.id === productId)
              ?.slug;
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
              categoryName: data.product.category.name,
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
  const loadError =
    resolution.key === resolutionKey ? resolution.error : "";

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
  const unavailableItems = items.filter(
    (line) => unavailableIds.includes(line.productId),
  );
  const hasRetryableItems = retryableIds.length > 0;
  const hasStockIssues = cartItems.some(
    ({ product, quantity }) => product.stock < 1 || quantity > product.stock,
  );
  const subtotalPaise = cartItems.reduce(
    (total, line) => total + line.product.pricePaise * line.quantity,
    0,
  );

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
      <main className="page-shell min-h-[55vh] py-16 md:py-24">
        <div className="empty-state mx-auto max-w-2xl">
          <p className="section-kicker">Your bag</p>
          <h1 className="mt-4 text-3xl font-medium tracking-[-0.05em]">
            {items.length > 0 ? "Some items need attention." : "A little room for something considered."}
          </h1>
          <p className="mt-3 text-sm leading-7 text-store-muted">
            {loadError ||
              "Your bag is empty. Browse the collection to find a place to start."}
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
          <div className="mt-7 flex justify-center">
            <Button label="Explore the collection" variant="primary" href="/" />
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="page-shell min-h-[60vh] py-12 md:py-20">
      <div className="mb-8 border-b border-store-line pb-7">
        <p className="section-kicker">Your selection</p>
        <h1 className="mt-3 text-4xl font-medium tracking-[-0.06em] md:text-5xl">
          Your bag <span className="text-store-muted">({cartItems.length})</span>
        </h1>
        <CheckoutProgress currentStep="cart" />
      </div>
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
              <span>{line.preview?.name ?? "An item"} is no longer available.</span>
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
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-16">
        <div>
          {cartItems.map(({ cartProductId, product, quantity }) => {
            const maxAllowed = Math.min(product.stock, MAX_CART_LINE_QUANTITY);
            const exceedsStock = product.stock > 0 && quantity > product.stock;
            return (
              <article key={cartProductId} className="cart-row">
                <Link
                  href={getProductHref(product)}
                  className="cart-row__image"
                  aria-label={`View ${product.name}`}
                >
                  <StoreImage
                    src={product.image}
                    alt={product.imageAlt}
                    fill
                    sizes="112px"
                  />
                </Link>
                <div className="min-w-0">
                  <p className="text-[0.65rem] uppercase tracking-[0.12em] text-store-muted">
                    {product.categoryName}
                  </p>
                  <Link
                    href={getProductHref(product)}
                    className="mt-1 inline-block text-sm font-medium text-store-ink no-underline hover:underline"
                  >
                    {product.name}
                  </Link>
                  <p className="mt-2 text-sm">
                    {formatPrice(product.pricePaise)}
                    {product.compareAtPricePaise ? (
                      <span className="product-card__compare ml-2">
                        MRP {formatPrice(product.compareAtPricePaise)}
                      </span>
                    ) : null}
                  </p>
                  {product.stock < 1 ? (
                    <p className="account-message mt-2" role="status">
                      Out of stock. Remove this item before checkout.
                    </p>
                  ) : exceedsStock ? (
                    <p className="account-message mt-2" role="status">
                      Only {product.stock} left in stock.{" "}
                      <button
                        className="underline"
                        onClick={() => setQuantity(cartProductId, product.stock)}
                        type="button"
                      >
                        Adjust to {product.stock}
                      </button>
                    </p>
                  ) : null}
                  <div className="mt-4 flex flex-wrap items-center gap-4">
                    <div
                      className="quantity-control"
                      aria-label={`Quantity for ${product.name}`}
                    >
                      <button
                        type="button"
                        aria-label={`Decrease ${product.name} quantity`}
                        onClick={() => setQuantity(cartProductId, quantity - 1)}
                      >
                        −
                      </button>
                      <span aria-live="polite">{quantity}</span>
                      <button
                        type="button"
                        aria-label={`Increase ${product.name} quantity`}
                        onClick={() => setQuantity(cartProductId, quantity + 1)}
                        disabled={quantity >= maxAllowed}
                      >
                        +
                      </button>
                    </div>
                    <button
                      type="button"
                      className="flex min-h-11 items-center gap-2 text-xs text-store-muted hover:text-store-ink"
                      onClick={() => removeItem(cartProductId)}
                    >
                      <StoreIcon name="remove" size={15} />
                      Remove
                    </button>
                  </div>
                </div>
                <p className="cart-row__total text-right text-sm font-medium">
                  {formatPrice(product.pricePaise * quantity)}
                </p>
              </article>
            );
          })}
        </div>

        <aside className="h-fit border border-store-line bg-white p-6">
          <h2 className="text-lg font-medium">Order summary</h2>
          <div className="mt-6 flex justify-between text-sm">
            <span className="text-store-muted">Subtotal</span>
            <span>{formatPrice(subtotalPaise)}</span>
          </div>
          <ShippingProgress subtotalPaise={subtotalPaise} />
          <p className="mt-4 border-t border-store-line pt-4 text-xs leading-6 text-store-muted">
            Current prices and stock are checked again by the server at
            checkout.
          </p>
          {hasStockIssues ? (
            <p className="account-message mt-4" role="alert">
              Adjust unavailable items before continuing to checkout.
            </p>
          ) : null}
          <Button
            label="Continue to checkout"
            variant="primary"
            href="/checkout"
            isDisabled={hasStockIssues}
            width="100%"
          />
          <Link
            href="/"
            className="mt-4 block text-center text-xs text-store-muted underline underline-offset-4"
          >
            Continue browsing
          </Link>
        </aside>
      </div>
    </main>
  );
}
