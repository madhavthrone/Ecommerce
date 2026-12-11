"use client";

import { Button } from "@astryxdesign/core/Button";
import Link from "next/link";
import { getProductHref, LOW_STOCK_THRESHOLD } from "@/lib/store-data";
import { useEffect, useRef, useState } from "react";
import { useCart } from "@/components/store/cart-provider";
import { ProductDescription } from "@/components/store/product-description";
import { StoreImage } from "@/components/store/store-image";
import { formatPrice, type StoreProduct } from "@/lib/store-data";

export function QuickViewDialog({
  product,
  onClose,
}: {
  product: StoreProduct;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { addItem } = useCart();
  const gallery =
    product.images?.length
      ? product.images
      : [{ url: product.image, altText: product.imageAlt }];
  const [selectedImage, setSelectedImage] = useState(0);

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
      aria-labelledby="quick-view-title"
      className="quick-view-dialog"
      data-lenis-prevent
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
        aria-label="Close quick view"
        className="quick-view-dialog__close"
        data-tooltip="Close quick view"
        onClick={onClose}
        type="button"
      >
        ×
      </button>
      <div className="quick-view-dialog__content">
        <div className="quick-view-dialog__media">
          <div className="quick-view-dialog__image">
            <StoreImage
              alt={gallery[selectedImage]?.altText ?? product.imageAlt}
              fill
              sizes="(max-width: 700px) 90vw, 42vw"
              src={gallery[selectedImage]?.url ?? product.image}
            />
            {gallery.length > 1 ? (
              <>
                <button
                  aria-label="Previous quick view image"
                  className="quick-view-dialog__image-control quick-view-dialog__image-control--previous"
                  data-tooltip="Previous image"
                  onClick={() =>
                    setSelectedImage((index) => (index - 1 + gallery.length) % gallery.length)
                  }
                  type="button"
                >
                  ‹
                </button>
                <button
                  aria-label="Next quick view image"
                  className="quick-view-dialog__image-control quick-view-dialog__image-control--next"
                  data-tooltip="Next image"
                  onClick={() => setSelectedImage((index) => (index + 1) % gallery.length)}
                  type="button"
                >
                  ›
                </button>
                <span aria-live="polite" className="quick-view-dialog__image-count">
                  {selectedImage + 1} / {gallery.length}
                </span>
              </>
            ) : null}
          </div>
          {gallery.length > 1 ? (
            <div aria-label="Quick view product images" className="quick-view-dialog__thumbnails">
              {gallery.map((image, index) => (
                <button
                  aria-label={`View image ${index + 1} of ${gallery.length}`}
                  aria-pressed={selectedImage === index}
                  className="quick-view-dialog__thumbnail"
                  key={`${image.url}-${index}`}
                  onClick={() => setSelectedImage(index)}
                  type="button"
                >
                  <StoreImage alt="" fill sizes="56px" src={image.url} />
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <div className="quick-view-dialog__details">
          <p className="section-kicker">From {product.categoryName}</p>
          <h2 className="quick-view-dialog__title" id="quick-view-title">
            {product.name}
          </h2>
          <p className="quick-view-dialog__price">
            {formatPrice(product.pricePaise)}
            {product.compareAtPricePaise ? (
              <span className="product-card__compare quick-view-dialog__mrp">
                MRP {formatPrice(product.compareAtPricePaise)}
              </span>
            ) : null}
          </p>
          <ProductDescription
            className="quick-view-dialog__description"
            text={product.description}
          />
          <p className={product.stock > 0 ? "quick-view-dialog__availability" : "quick-view-dialog__availability is-unavailable"}>
            <span aria-hidden="true" />
            {product.stock > 0
              ? product.stock <= (product.lowStockThreshold ?? LOW_STOCK_THRESHOLD)
                ? `Only ${product.stock} left in stock`
                : "Available to add to your bag"
              : "Currently out of stock"}
          </p>
          <div className="quick-view-dialog__actions">
            <Button
              label={product.stock < 1 ? "Out of stock" : "Add to bag"}
              variant="primary"
              isDisabled={product.stock < 1}
              onClick={(event) => {
                addItem(product, 1, { sourceElement: event.currentTarget });
                onClose();
              }}
            />
            <Link
              className="quick-view-dialog__details-link"
              href={getProductHref(product)}
              onClick={onClose}
            >
              View full details
            </Link>
          </div>
        </div>
      </div>
    </dialog>
  );
}
