"use client";

import { useEffect, useRef, useState } from "react";
import { StoreIcon } from "@/components/store/icons";
import { useWishlist } from "@/components/store/wishlist-provider";
import type { StoreProduct } from "@/lib/store-data";

export function WishlistButton({
  product,
  className = "",
}: {
  product: StoreProduct;
  className?: string;
}) {
  const { products, status, toggleProduct } = useWishlist();
  const [pending, setPending] = useState(false);
  const [sprinkling, setSprinkling] = useState(false);
  const [popping, setPopping] = useState(false);
  const sprinkleTimer = useRef<number | null>(null);
  const isSaved = products.some((item) => item.id === product.id);

  useEffect(
    () => () => {
      if (sprinkleTimer.current !== null) {
        window.clearTimeout(sprinkleTimer.current);
      }
    },
    [],
  );

  async function handleToggle() {
    if (pending) return;
    setPending(true);
    setPopping(true);
    if (!isSaved) {
      setSprinkling(true);
    }
    if (sprinkleTimer.current !== null) {
      window.clearTimeout(sprinkleTimer.current);
    }
    sprinkleTimer.current = window.setTimeout(() => {
      setPopping(false);
      setSprinkling(false);
      sprinkleTimer.current = null;
    }, 720);
    try {
      await toggleProduct(product);
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      aria-label={
        isSaved
          ? `Remove ${product.name} from wishlist`
          : `Save ${product.name} to wishlist`
      }
      aria-pressed={isSaved}
      className={`wishlist-button${isSaved ? " is-saved" : ""}${sprinkling ? " is-sprinkling" : ""}${popping ? " is-popping" : ""} ${className}`}
      data-tooltip={isSaved ? "Remove from wishlist" : "Add to wishlist"}
      disabled={pending || status === "loading"}
      onClick={handleToggle}
      type="button"
    >
      <StoreIcon name="heart" size={18} />
      <span aria-hidden="true" className="wishlist-button__sprinkle wishlist-button__sprinkle--one">✦</span>
      <span aria-hidden="true" className="wishlist-button__sprinkle wishlist-button__sprinkle--two">·</span>
      <span aria-hidden="true" className="wishlist-button__sprinkle wishlist-button__sprinkle--three">✧</span>
      <span aria-hidden="true" className="wishlist-button__sprinkle wishlist-button__sprinkle--four">·</span>
    </button>
  );
}
