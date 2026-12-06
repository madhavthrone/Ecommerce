"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ProductCard } from "@/components/store/product-card";
import type { StoreProduct } from "@/lib/store-data";
import { useInertialDrag } from "@/components/store/use-inertial-drag";

export function ProductCarousel({
  label,
  products,
}: {
  label: string;
  products: StoreProduct[];
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [canScrollBack, setCanScrollBack] = useState(false);
  const [canScrollForward, setCanScrollForward] = useState(products.length > 1);
  const dragHandlers = useInertialDrag();

  const updateControls = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    setCanScrollBack(track.scrollLeft > 2);
    setCanScrollForward(track.scrollLeft + track.clientWidth < track.scrollWidth - 2);
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const frame = requestAnimationFrame(updateControls);
    const observer = new ResizeObserver(updateControls);
    observer.observe(track);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [products.length, updateControls]);

  const scroll = (direction: -1 | 1) => {
    const track = trackRef.current;
    if (!track) return;
    const firstItem = track.querySelector<HTMLElement>(".product-carousel__item");
    const gap = Number.parseFloat(getComputedStyle(track).columnGap) || 0;
    const distance = firstItem ? firstItem.offsetWidth + gap : track.clientWidth * 0.8;
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth";
    track.scrollBy({ left: direction * distance * 2, behavior });
  };

  return (
    <div className="product-carousel">
      <div
        aria-label={label}
        className="product-carousel__track"
        {...dragHandlers}
        onScroll={updateControls}
        ref={trackRef}
        role="region"
        tabIndex={0}
      >
        {products.map((product, index) => (
          <div
            className="product-carousel__item"
            data-stagger-index={Math.min(index, 8)}
            key={product.id}
          >
            <ProductCard product={product} />
          </div>
        ))}
      </div>
      {products.length > 1 ? (
        <div aria-label={`${label} carousel controls`} className="product-carousel__controls">
          <button
            aria-label={`Previous ${label}`}
            className="product-carousel__arrow"
            disabled={!canScrollBack}
            onClick={() => scroll(-1)}
            type="button"
          >
            ‹
          </button>
          <button
            aria-label={`Next ${label}`}
            className="product-carousel__arrow"
            disabled={!canScrollForward}
            onClick={() => scroll(1)}
            type="button"
          >
            ›
          </button>
        </div>
      ) : null}
    </div>
  );
}
