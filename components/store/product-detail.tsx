"use client";

import { Button } from "@astryxdesign/core/Button";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  MAX_CART_LINE_QUANTITY,
  useCart,
} from "@/components/store/cart-provider";
import {
  LOW_STOCK_THRESHOLD,
  formatPrice,
  getProductHref,
  type StoreProduct,
} from "@/lib/store-data";
import { WishlistButton } from "@/components/store/wishlist-button";
import { StoreIcon } from "@/components/store/icons";
import { useRecentlyViewed } from "@/components/store/recently-viewed-provider";
import { ProductDiscovery } from "@/components/store/product-discovery";
import { ProductReviews } from "@/components/store/product-reviews";
import { ProductDescription } from "@/components/store/product-description";
import { StoreImage } from "@/components/store/store-image";
import { whatsappChatUrl } from "@/lib/store-social-links";
import type { PublicProductRatingSummary } from "@/lib/public-reviews";

export function ProductDetail({
  product,
  recommendations,
  complementary,
  ratingSummary,
}: {
  product: StoreProduct;
  recommendations: StoreProduct[];
  complementary: StoreProduct[];
  ratingSummary: PublicProductRatingSummary | null;
}) {
  const [quantity, setQuantity] = useState(1);
  const [selectedImage, setSelectedImage] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const { addItem } = useCart();
  const router = useRouter();
  const { recordViewed } = useRecentlyViewed();
  const addActionRef = useRef<HTMLDivElement>(null);
  const touchStartX = useRef<number | null>(null);
  const [showStickyAction, setShowStickyAction] = useState(false);
  const [shareMessage, setShareMessage] = useState("");
  const maxQuantity = Math.max(1, Math.min(product.stock, MAX_CART_LINE_QUANTITY));
  const isLowStock =
    product.stock > 0 && product.stock <= (product.lowStockThreshold ?? LOW_STOCK_THRESHOLD);
  const gallery =
    product.images?.length && product.images.length > 0
      ? product.images
      : [{ url: product.image, altText: product.imageAlt }];
  const activeImage = gallery[selectedImage] ?? gallery[0];

  async function shareProduct() {
    const url = `${window.location.origin}${getProductHref(product)}`;
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({
          title: product.name,
          text: product.description,
          url,
        });
        setShareMessage("Product shared.");
      } else {
        await navigator.clipboard.writeText(url);
        setShareMessage("Product link copied.");
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setShareMessage("Sharing is unavailable. Please try copying the page URL.");
    }
  }

  useEffect(() => {
    recordViewed(product.slug);
  }, [product.slug, recordViewed]);

  useEffect(() => {
    const element = addActionRef.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => setShowStickyAction(!entry.isIntersecting),
      { threshold: 0.1 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <main className="page-shell py-10 md:py-16">
      <nav aria-label="Breadcrumb" className="mb-8 text-xs text-store-muted">
        <Link href="/" className="text-store-muted no-underline hover:underline">
          Shop
        </Link>
        <span className="mx-2">/</span>
        <Link
          href={`/category/${product.categorySlug}`}
          className="text-store-muted no-underline hover:underline"
        >
          {product.categoryName}
        </Link>
        <span className="mx-2">/</span>
        <span aria-current="page" className="text-store-ink">
          {product.name}
        </span>
      </nav>

      <div className="grid gap-9 min-[900px]:grid-cols-2 min-[900px]:gap-16">
        <div
          className="detail-gallery"
          onTouchStart={(event) => {
            touchStartX.current = event.changedTouches[0]?.clientX ?? null;
          }}
          onTouchEnd={(event) => {
            const startX = touchStartX.current;
            const endX = event.changedTouches[0]?.clientX;
            touchStartX.current = null;
            if (startX === null || endX === undefined || gallery.length < 2) return;
            const delta = endX - startX;
            if (Math.abs(delta) < 44) return;
            setSelectedImage((index) =>
              (index + (delta < 0 ? 1 : -1) + gallery.length) % gallery.length,
            );
          }}
        >
          <div className="detail-image">
            <div className="detail-image__actions">
              <WishlistButton
                className="detail-image__action-button"
                product={product}
              />
              <button
                aria-label={`Share ${product.name}`}
                className="detail-image__action-button"
                data-tooltip="Share product"
                onClick={() => void shareProduct()}
                type="button"
              >
                <StoreIcon name="share" size={18} />
              </button>
            </div>
            <button
              aria-label={`Zoom image ${selectedImage + 1}: ${activeImage.altText}`}
              className="detail-image__zoom-trigger"
              onClick={() => setZoomOpen(true)}
              onPointerMove={(event) => {
                if (event.pointerType === "touch") return;
                const bounds = event.currentTarget.getBoundingClientRect();
                if (!bounds.width || !bounds.height) return;
                event.currentTarget.style.setProperty(
                  "--zoom-x",
                  `${((event.clientX - bounds.left) / bounds.width) * 100}%`,
                );
                event.currentTarget.style.setProperty(
                  "--zoom-y",
                  `${((event.clientY - bounds.top) / bounds.height) * 100}%`,
                );
                event.currentTarget.classList.add("is-hover-zoomed");
              }}
              onPointerLeave={(event) => {
                event.currentTarget.classList.remove("is-hover-zoomed");
              }}
              type="button"
            >
              <StoreImage
                key={activeImage.url}
                src={activeImage.url}
                alt={activeImage.altText}
                fill
                priority
                sizes="(max-width: 768px) 100vw, 50vw"
              />
            </button>
            {gallery.length > 1 ? (
              <div aria-label="Product image controls" className="detail-image__controls" role="group">
                <button
                  aria-label="Previous product image"
                  className="detail-image__arrow is-previous"
                  onClick={() =>
                    setSelectedImage((index) => (index - 1 + gallery.length) % gallery.length)
                  }
                  type="button"
                >
                  ‹
                </button>
                <button
                  aria-label="Next product image"
                  className="detail-image__arrow is-next"
                  onClick={() =>
                    setSelectedImage((index) => (index + 1) % gallery.length)
                  }
                  type="button"
                >
                  ›
                </button>
              </div>
            ) : null}
          </div>
          {gallery.length > 1 ? (
            <div
              aria-label="Product images"
              className="product-thumbnails"
              role="group"
            >
              {gallery.map((image, index) => (
                <button
                  aria-label={`View image ${index + 1} of ${gallery.length}`}
                  aria-pressed={selectedImage === index}
                  className="product-thumbnail"
                  key={`${image.url}-${index}`}
                  onClick={() => setSelectedImage(index)}
                  onMouseEnter={() => setSelectedImage(index)}
                  type="button"
                >
                  <StoreImage
                    alt=""
                    fill
                    sizes="72px"
                    src={image.url}
                  />
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <div className="product-detail__summary">
          <p className="section-kicker">{product.categoryName}</p>
          <h1 className="product-detail__title">
            {product.name}
          </h1>
          {product.shortDescription ? (
            <p className="mb-4 text-sm leading-6 text-store-muted">
              {product.shortDescription}
            </p>
          ) : null}
          {ratingSummary && ratingSummary.total > 0 && ratingSummary.averageRating !== null ? (
            <a
              aria-label={`Average rating ${ratingSummary.averageRating.toFixed(1)} out of 5 from ${ratingSummary.total} ${ratingSummary.total === 1 ? "review" : "reviews"}`}
              className="mb-4 inline-flex items-center gap-2 text-sm text-store-ink no-underline hover:underline"
              href="#product-reviews"
            >
              <strong>{ratingSummary.averageRating.toFixed(1)}</strong>
              <span aria-hidden="true" className="text-amber-500">★</span>
              <span className="text-store-muted">
                ({ratingSummary.total} {ratingSummary.total === 1 ? "review" : "reviews"})
              </span>
            </a>
          ) : ratingSummary ? (
            <p className="mb-4 text-sm text-store-muted">
              {ratingSummary.total === 0 ? "No ratings yet." : "Rating unavailable."}
            </p>
          ) : (
            <p className="mb-4 text-sm text-store-muted" role="status">
              Rating temporarily unavailable.
            </p>
          )}
          <div className="product-detail__price-row">
            <span className="product-detail__price">
              {formatPrice(product.pricePaise)}
            </span>
            {product.compareAtPricePaise &&
            product.compareAtPricePaise > product.pricePaise ? (
              <span className="product-detail__compare">
                MRP {formatPrice(product.compareAtPricePaise)}
              </span>
            ) : null}
          </div>
          {shareMessage ? (
            <p aria-live="polite" className="product-detail__share-message" role="status">
              {shareMessage}
            </p>
          ) : null}
          <p className="product-detail__shipping-note">
            Expected delivery: 7–10 working days across India, subject to
            serviceability. Shipping charges, if any, are shown at checkout.
          </p>
          <div className="product-detail__availability" role="status">
            <span
              aria-hidden="true"
              className={
                product.stock > 0
                  ? isLowStock
                    ? "product-detail__availability-dot is-low-stock"
                    : "product-detail__availability-dot is-available"
                  : "product-detail__availability-dot"
              }
            />
            {product.stock < 1
              ? "Currently unavailable"
              : isLowStock
                ? "Limited availability"
                : "Available"}
          </div>
          <div
            className="product-detail__purchase-actions"
            ref={addActionRef}
          >
            <div className="quantity-control" aria-label="Quantity">
              <button
                type="button"
                aria-label="Decrease quantity"
                disabled={quantity <= 1 || product.stock < 1}
                onClick={() => setQuantity((current) => Math.max(1, current - 1))}
              >
                −
              </button>
              <span aria-live="polite">{product.stock < 1 ? 0 : quantity}</span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() =>
                  setQuantity((current) => Math.min(maxQuantity, current + 1))
                }
                disabled={product.stock < 1 || quantity >= maxQuantity}
              >
                +
              </button>
            </div>
            <div className="product-detail__purchase-buttons">
              <Button
                label={product.stock < 1 ? "Unavailable" : "Add to bag"}
                variant="primary"
                size="sm"
                isDisabled={product.stock < 1}
                onClick={(event) =>
                  addItem(product, quantity, {
                    openDrawer: true,
                    sourceElement: event.currentTarget,
                  })
                }
              />
              <Button
                label="Buy now"
                variant="primary"
                size="sm"
                isDisabled={product.stock < 1}
                onClick={(event) => {
                  if (
                    addItem(product, quantity, {
                      openDrawer: false,
                      sourceElement: event.currentTarget,
                    })
                  ) {
                    router.push("/checkout");
                  }
                }}
              />
            </div>
          </div>
          <div className="product-detail__accordions">
            {product.weight || product.dimensions || product.countryOfOrigin ? (
              <details className="product-detail__accordion">
                <summary>Product details</summary>
                <dl className="grid gap-2 text-sm">
                  {product.weight ? <div className="flex justify-between gap-4"><dt>Weight</dt><dd>{product.weight}</dd></div> : null}
                  {product.dimensions ? <div className="flex justify-between gap-4"><dt>Dimensions</dt><dd>{product.dimensions}</dd></div> : null}
                  {product.countryOfOrigin ? <div className="flex justify-between gap-4"><dt>Country of origin</dt><dd>{product.countryOfOrigin}</dd></div> : null}
                </dl>
              </details>
            ) : null}
            <details className="product-detail__accordion" open>
              <summary>Product description</summary>
              <ProductDescription text={product.description} />
            </details>
            <details className="product-detail__accordion">
              <summary>Shipping</summary>
              <p>
                Expected delivery is 7–10 working days across India, subject to
                postal-code and courier serviceability. Any applicable shipping
                charge is shown at checkout. Tracking details appear in your
                order information when available.
              </p>
            </details>
            <details className="product-detail__accordion">
              <summary>Returns &amp; refunds</summary>
              <p>
                Returns are accepted only for damaged or defective items
                reported within 72 hours of delivery. Send an unboxing video
                through{" "}
                {whatsappChatUrl ? (
                  <a
                    href={whatsappChatUrl}
                    rel="noreferrer"
                    target="_blank"
                  >
                    WhatsApp
                  </a>
                ) : (
                  "WhatsApp (contact option currently unavailable)"
                )}{" "}
                and submit a request from your order details. The store covers
                return shipping for approved claims; a refund or replacement
                may be offered after review. Refunds take 7–15 working days
                after initiation.
              </p>
            </details>
          </div>
        </div>
      </div>
      {zoomOpen ? (
        <ProductZoomDialog
          images={gallery}
          selectedImage={selectedImage}
          onSelect={setSelectedImage}
          onClose={() => setZoomOpen(false)}
        />
      ) : null}
      <ProductReviews slug={product.slug} />
      <ProductDiscovery
        complementary={complementary}
        currentSlug={product.slug}
        recommendations={recommendations}
      />
      {showStickyAction && product.stock > 0 ? (
        <div className="mobile-sticky-add">
          <div>
            <span>{product.name}</span>
            <strong>{formatPrice(product.pricePaise)}</strong>
          </div>
          <Button
            label="Add to bag"
            variant="primary"
            onClick={(event) =>
              addItem(product, quantity, {
                openDrawer: true,
                sourceElement: event.currentTarget,
              })
            }
          />
        </div>
      ) : null}
    </main>
  );
}

function ProductZoomDialog({
  images,
  selectedImage,
  onSelect,
  onClose,
}: {
  images: { url: string; altText: string }[];
  selectedImage: number;
  onSelect: (index: number) => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const image = images[selectedImage];
  const [zoomPoint, setZoomPoint] = useState<{ x: number; y: number } | null>(
    null,
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();
    return () => {
      document.body.style.overflow = previousOverflow;
      if (dialog.open) dialog.close();
      if (previousFocused && previousFocused.isConnected) {
        previousFocused.focus();
      }
    };
  }, []);

  return (
    <dialog
      aria-label={`Product image ${selectedImage + 1} of ${images.length}`}
      className="product-zoom-dialog"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
      ref={dialogRef}
    >
      <button
        aria-label="Close zoomed image"
        className="product-zoom-dialog__close"
        onClick={onClose}
        type="button"
      >
        ×
      </button>
      <div className="product-zoom-dialog__layout">
        <div className="product-zoom-dialog__media">
          <div
            className="product-zoom-dialog__stage"
            onPointerMove={(event) => {
              if (event.pointerType === "touch") return;
              const bounds = event.currentTarget.getBoundingClientRect();
              if (!bounds.width || !bounds.height) return;
              setZoomPoint({
                x: Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width)),
                y: Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height)),
              });
            }}
            onPointerLeave={() => setZoomPoint(null)}
          >
            <StoreImage
              key={image.url}
              alt={image.altText}
              fill
              priority
              sizes="(max-width: 760px) 94vw, 48vw"
              src={image.url}
            />
            {zoomPoint ? (
              <span
                aria-hidden="true"
                className="product-zoom-dialog__lens"
                style={{
                  left: `${zoomPoint.x * 100}%`,
                  top: `${zoomPoint.y * 100}%`,
                }}
              />
            ) : null}
          </div>
          <div aria-hidden="true" className="product-zoom-dialog__magnifier">
            {zoomPoint ? (
              <StoreImage
                alt=""
                className="product-zoom-dialog__magnifier-image"
                height={1000}
                sizes="1000px"
                src={image.url}
                width={1000}
                style={{
                  left: `${50 - zoomPoint.x * 250}%`,
                  top: `${50 - zoomPoint.y * 250}%`,
                }}
              />
            ) : (
              <span>Hover over the image to zoom in</span>
            )}
          </div>
        </div>
        {images.length > 1 ? (
          <div aria-label="Choose product image" className="product-zoom-dialog__thumbnails" role="group">
            {images.map((item, index) => (
              <button
                aria-label={`View image ${index + 1} of ${images.length}`}
                aria-pressed={selectedImage === index}
                className="product-zoom-dialog__thumbnail"
                key={`${item.url}-${index}`}
                onClick={() => {
                  onSelect(index);
                  setZoomPoint(null);
                }}
                type="button"
              >
                <StoreImage alt="" fill sizes="64px" src={item.url} />
              </button>
            ))}
          </div>
        ) : null}
      </div>
      {images.length > 1 ? (
        <div className="product-zoom-dialog__controls">
          <button
            aria-label="Previous product image"
            onClick={() => {
              onSelect((selectedImage - 1 + images.length) % images.length);
              setZoomPoint(null);
            }}
            type="button"
          >
            ‹
          </button>
          <span aria-live="polite">
            {selectedImage + 1} / {images.length}
          </span>
          <button
            aria-label="Next product image"
            onClick={() => {
              onSelect((selectedImage + 1) % images.length);
              setZoomPoint(null);
            }}
            type="button"
          >
            ›
          </button>
        </div>
      ) : null}
    </dialog>
  );
}
