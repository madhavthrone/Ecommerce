"use client";

import { Card } from "@astryxdesign/core/Card";
import { Button } from "@astryxdesign/core/Button";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  MAX_CART_LINE_QUANTITY,
  useCart,
} from "@/components/store/cart-provider";
import { StoreIcon } from "@/components/store/icons";
import { QuickViewDialog } from "@/components/store/quick-view-dialog";
import { StoreImage } from "@/components/store/store-image";
import { WishlistButton } from "@/components/store/wishlist-button";
import { useCardTilt } from "@/components/store/use-card-tilt";
import {
  LOW_STOCK_THRESHOLD,
  formatPrice,
  getProductHref,
  type StoreProduct,
} from "@/lib/store-data";

const subscribeToHydration = () => () => {};
const getHydrationSnapshot = () => true;
const getServerHydrationSnapshot = () => false;

export function ProductCard({ product }: { product: StoreProduct }) {
  const { items, addItem, setQuantity } = useCart();
  const cartHydrated = useSyncExternalStore(
    subscribeToHydration,
    getHydrationSnapshot,
    getServerHydrationSnapshot,
  );
  const [quickViewOpen, setQuickViewOpen] = useState(false);
  const [selectedImage, setSelectedImage] = useState(0);
  const [justAdded, setJustAdded] = useState(false);
  const successTimer = useRef<number | null>(null);
  const tiltHandlers = useCardTilt();
  const cartQuantity = cartHydrated
    ? (items.find((item) => item.productId === product.id)?.quantity ?? 0)
    : 0;
  const maxAllowed = Math.min(product.stock, MAX_CART_LINE_QUANTITY);
  const gallery = product.images?.length
    ? product.images
    : [{ url: product.image, altText: product.imageAlt }];
  const activeImage = gallery[selectedImage] ?? gallery[0];

  useEffect(
    () => () => {
      if (successTimer.current !== null) {
        window.clearTimeout(successTimer.current);
      }
    },
    [],
  );

  const discountPercent =
    product.compareAtPricePaise !== undefined &&
    product.compareAtPricePaise > product.pricePaise
      ? Math.round(
          ((product.compareAtPricePaise - product.pricePaise) /
            product.compareAtPricePaise) *
            100,
        )
      : 0;

  return (
    <Card
      variant="transparent"
      padding={0}
      className="product-card"
      data-testid={`product-card-${product.slug}`}
    >
      <div className="product-card__media" {...tiltHandlers}>
        <Link
          href={getProductHref(product)}
          className="product-card__image-link"
          aria-label={`View ${product.name}, image ${selectedImage + 1} of ${gallery.length}`}
          onClick={(event) => {
            if (
              event.button !== 0 ||
              event.metaKey ||
              event.ctrlKey ||
              event.shiftKey ||
              event.altKey
            ) {
              return;
            }
            const imageElement = event.currentTarget.querySelector("img");
            if (!imageElement) return;
            const bounds = imageElement.getBoundingClientRect();
            try {
              sessionStorage.setItem(
                "product-stage-transition",
                JSON.stringify({
                  target: getProductHref(product),
                  rect: {
                    left: bounds.left,
                    top: bounds.top,
                    width: bounds.width,
                    height: bounds.height,
                  },
                  image: activeImage.url,
                  at: Date.now(),
                }),
              );
            } catch {
              // The destination fades in normally when storage is unavailable.
            }
          }}
        >
          <StoreImage
            src={activeImage.url}
            alt={activeImage.altText}
            fill
            sizes="(max-width: 639px) 100vw, (max-width: 899px) 50vw, (max-width: 1199px) 33vw, (max-width: 1399px) 25vw, 20vw"
            className="product-card__image product-card__image--primary"
          />
          {gallery.length > 1 && selectedImage === 0 ? (
            <StoreImage
              aria-hidden="true"
              src={gallery[1].url}
              alt=""
              fill
              sizes="(max-width: 639px) 100vw, (max-width: 899px) 50vw, (max-width: 1199px) 33vw, (max-width: 1399px) 25vw, 20vw"
              className="product-card__image product-card__image--hover"
            />
          ) : null}
        </Link>
        {gallery.length > 1 ? (
          <div
            aria-label="Product image gallery"
            className="product-card__gallery-controls"
            role="group"
          >
            <button
              aria-label="Previous product image"
              className="product-card__gallery-arrow"
              data-tooltip="Previous image"
              onClick={() =>
                setSelectedImage(
                  (index) => (index - 1 + gallery.length) % gallery.length,
                )
              }
              title="Previous image"
              type="button"
            >
              ‹
            </button>
            <span aria-live="polite">
              {selectedImage + 1} / {gallery.length}
            </span>
            <button
              aria-label="Next product image"
              className="product-card__gallery-arrow"
              data-tooltip="Next image"
              onClick={() =>
                setSelectedImage((index) => (index + 1) % gallery.length)
              }
              title="Next image"
              type="button"
            >
              ›
            </button>
          </div>
        ) : null}
        {justAdded ? (
          <div aria-hidden="true" className="product-card__added-overlay">
            <span className="bag-added-overlay__icon">
              <svg viewBox="0 0 48 48" fill="none">
                <path d="M12 17h24l3 25H9l3-25Z" />
                <path d="M18 19v-5a6 6 0 0 1 12 0v5" />
                <path className="bag-added-overlay__check" d="m18 29 4 4 9-10" />
              </svg>
            </span>
            <span>Added to your bag</span>
          </div>
        ) : null}
      </div>
      <div className="product-card__image-actions">
        <WishlistButton product={product} />
        <button
          aria-label={`Quick view ${product.name}`}
          className="product-card__quick-view"
          data-tooltip="Quick view"
          onClick={() => setQuickViewOpen(true)}
          type="button"
        >
          <StoreIcon name="eye" size={15} />
        </button>
      </div>
      <div className="product-card__details">
        <Link href={getProductHref(product)} className="product-card__name">
          {product.name}
        </Link>
        <div className="product-card__price-row">
          <span className="product-card__price">
            {formatPrice(product.pricePaise)}
          </span>
          {product.compareAtPricePaise !== undefined &&
          product.compareAtPricePaise > product.pricePaise ? (
            <>
              <s className="product-card__compare">
                MRP {formatPrice(product.compareAtPricePaise)}
              </s>
              {discountPercent >= 1 ? (
                <span className="product-card__discount">
                  {discountPercent}% off
                </span>
              ) : null}
            </>
          ) : null}
        </div>
        {product.stock > 0 && product.stock <= (product.lowStockThreshold ?? LOW_STOCK_THRESHOLD) ? (
          <p className="product-card__stock-note">
            Limited availability
          </p>
        ) : null}
        <div className="product-card__actions">
          {cartQuantity > 0 ? (
            <div
              aria-label={`${product.name} quantity in bag`}
              className="product-card__quantity"
            >
              <button
                aria-label={`Decrease ${product.name} quantity`}
                onClick={() => setQuantity(product.id, cartQuantity - 1)}
                type="button"
              >
                −
              </button>
              <output aria-live="polite" aria-label="Quantity in bag">
                {cartQuantity}
              </output>
              <button
                aria-label={`Increase ${product.name} quantity`}
                disabled={cartQuantity >= maxAllowed}
                onClick={() => setQuantity(product.id, cartQuantity + 1)}
                type="button"
              >
                +
              </button>
            </div>
          ) : (
          <div
            className={`product-card__add-button${justAdded ? " is-added" : ""}`}
          >
            <Button
              label={product.stock < 1 ? "Unavailable" : "Add to bag"}
              variant="primary"
              size="sm"
              isDisabled={product.stock < 1 || cartQuantity >= maxAllowed}
              onClick={(event) => {
                if (
                  !addItem(product, 1, { sourceElement: event.currentTarget })
                ) {
                  return;
                }
                setJustAdded(true);
                if (successTimer.current !== null) {
                  window.clearTimeout(successTimer.current);
                }
                successTimer.current = window.setTimeout(
                  () => setJustAdded(false),
                  1100,
                );
              }}
            />
            {justAdded ? (
              <span aria-hidden="true" className="product-card__added-check">
                <svg fill="none" viewBox="0 0 16 16">
                  <path d="m3 8 3.2 3.2L13 4.5" />
                </svg>
              </span>
            ) : null}
            <span aria-live="polite" className="sr-only">
              {justAdded ? "Added to bag" : ""}
            </span>
          </div>
          )}
        </div>
      </div>
      {quickViewOpen ? (
        <QuickViewDialog
          onClose={() => setQuickViewOpen(false)}
          product={product}
        />
      ) : null}
    </Card>
  );
}
