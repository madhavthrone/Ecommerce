"use client";

import Link from "next/link";
import { ProductCard } from "@/components/store/product-card";
import type { StoreCategory, StoreProduct } from "@/lib/store-data";

export function ProductFan({
  category,
  active,
  index,
  products,
  panelRef,
}: {
  category: StoreCategory;
  active: boolean;
  index: number;
  products: StoreProduct[];
  panelRef: (element: HTMLDivElement | null) => void;
}) {
  const capped = products.length > 6;
  const visibleProducts = capped ? products.slice(0, 5) : products.slice(0, 6);
  const hasViewAll = capped;
  const count = visibleProducts.length + (hasViewAll ? 1 : 0);

  return (
    <div
      aria-hidden={!active}
      className={`product-fan${visibleProducts.length <= 2 ? " product-fan--few" : ""}`}
      data-fan-index={index}
      inert={!active}
      ref={panelRef}
    >
      {visibleProducts.map((product, productIndex) => (
        <div
          className="product-fan__item"
          data-cursor-label="View"
          data-fan-position={productIndex}
          data-fan-count={count}
          key={product.id}
        >
          <ProductCard product={product} />
        </div>
      ))}
      {hasViewAll ? (
        <Link
          className="product-fan__view-all product-fan__item"
          data-cursor-label="View"
          data-fan-position={count - 1}
          data-fan-count={count}
          href={`/category/${category.slug}`}
        >
          <span className="section-kicker">Collection {String(index + 1).padStart(2, "0")}</span>
          <strong>View all</strong>
          <span aria-hidden="true">↗</span>
        </Link>
      ) : null}
    </div>
  );
}
