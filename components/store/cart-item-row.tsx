"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { StoreIcon } from "@/components/store/icons";
import { StoreImage } from "@/components/store/store-image";
import {
  formatPrice,
  getProductHref,
  type StoreProduct,
} from "@/lib/store-data";

export function CartItemRow({
  product,
  cartProductId,
  quantity,
  maxAllowed,
  exceedsStock,
  delay,
  highlighted,
  rowRef,
  onQuantityChange,
  onLimit,
  onRemove,
}: {
  product: StoreProduct;
  cartProductId: string;
  quantity: number;
  maxAllowed: number;
  exceedsStock: boolean;
  delay: number;
  highlighted: boolean;
  rowRef: (node: HTMLElement | null) => void;
  onQuantityChange: (quantity: number) => void;
  onLimit: () => void;
  onRemove: () => void;
}) {
  const [removing, setRemoving] = useState(false);
  const [atLimit, setAtLimit] = useState(false);
  const removeTimer = useRef<number | null>(null);
  const limitTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (removeTimer.current !== null)
        window.clearTimeout(removeTimer.current);
      if (limitTimer.current !== null) window.clearTimeout(limitTimer.current);
    },
    [],
  );

  function handleRemove() {
    if (removing) return;
    setRemoving(true);
    removeTimer.current = window.setTimeout(onRemove, 260);
  }

  function handleIncrease() {
    if (quantity >= maxAllowed) {
      setAtLimit(true);
      onLimit();
      if (limitTimer.current !== null) window.clearTimeout(limitTimer.current);
      limitTimer.current = window.setTimeout(() => setAtLimit(false), 500);
      return;
    }
    onQuantityChange(quantity + 1);
  }

  return (
    <article
      aria-label={`${product.name}, quantity ${quantity}`}
      className={`cart-row${removing ? " is-removing" : ""}${highlighted ? " is-recent" : ""}`}
      data-cart-product-id={cartProductId}
      ref={rowRef}
      style={{ "--cart-row-delay": `${delay}ms` } as CSSProperties}
      tabIndex={-1}
    >
      <Link
        aria-label={`View ${product.name}`}
        className="cart-row__image"
        data-cart-image-id={cartProductId}
        href={getProductHref(product)}
      >
        <StoreImage
          src={product.image}
          alt={product.imageAlt}
          fill
          sizes="(min-width: 900px) 112px, 84px"
        />
      </Link>
      <div className="cart-row__details">
        <p className="cart-row__collection">{product.categoryName}</p>
        <Link href={getProductHref(product)} className="cart-row__name">
          {product.name}
        </Link>
        <p className="cart-row__unit-price">
          {formatPrice(product.pricePaise)}
          {product.compareAtPricePaise ? (
            <span className="product-card__compare">
              MRP {formatPrice(product.compareAtPricePaise)}
            </span>
          ) : null}
        </p>
        {product.stock < 1 ? (
          <p className="cart-row__stock" role="status">
            Out of stock. Remove this item before checkout.
          </p>
        ) : exceedsStock ? (
          <p className="cart-row__stock" role="status">
            Only {product.stock} left in stock.{" "}
            <button
              className="cart-row__adjust"
              onClick={() => onQuantityChange(product.stock)}
              type="button"
            >
              Adjust to {product.stock}
            </button>
          </p>
        ) : quantity >= maxAllowed ? (
          <p className="cart-row__stock" role="status">
            Only {product.stock} left in stock.
          </p>
        ) : null}
        <div className="cart-row__controls">
          <div
            aria-label={`Quantity for ${product.name}`}
            className="quantity-control"
          >
            <button
              aria-label={`Decrease ${product.name} quantity`}
              onClick={() =>
                quantity === 1 ? handleRemove() : onQuantityChange(quantity - 1)
              }
              type="button"
            >
              −
            </button>
            <Odometer value={String(quantity)} />
            <button
              aria-label={
                quantity >= maxAllowed
                  ? `Increase quantity of ${product.name} (stock limit reached)`
                  : `Increase quantity of ${product.name}`
              }
              className={atLimit ? "is-limit" : ""}
              onClick={handleIncrease}
              type="button"
            >
              +
            </button>
          </div>
          <button
            aria-label={`Remove ${product.name} from bag`}
            className="cart-row__remove"
            disabled={removing}
            onClick={handleRemove}
            type="button"
          >
            <StoreIcon name="remove" size={15} />
            {removing ? "Removing" : "Remove"}
          </button>
        </div>
      </div>
      <p className="cart-row__total">
        <span className="cart-row__total-label">Line total</span>
        <Odometer value={formatPrice(product.pricePaise * quantity)} />
      </p>
    </article>
  );
}

export function Odometer({ value }: { value: string }) {
  return (
    <span aria-label={value} className="cart-odometer">
      <span aria-hidden="true" className="cart-odometer__value" key={value}>
        {value}
      </span>
    </span>
  );
}
