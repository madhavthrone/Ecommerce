import { ProductCard } from "@/components/store/product-card";
import type { StoreProduct } from "@/lib/store-data";

export function ProductCarousel({
  label,
  products,
  className = "",
  endHref,
  endLabel = "View all",
}: {
  label: string;
  products: StoreProduct[];
  className?: string;
  endHref?: string;
  endLabel?: string;
}) {
  return (
    <div className="product-carousel">
      <div
        aria-label={label}
        className={`product-carousel__track ${className}`.trim()}
        role="region"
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
        {endHref ? (
          <div className="product-carousel__item product-carousel__end-card">
            <a href={endHref}>
              <span>{endLabel}</span>
              <span aria-hidden="true">↗</span>
            </a>
          </div>
        ) : null}
      </div>
    </div>
  );
}
