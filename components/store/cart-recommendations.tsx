"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { StoreImage } from "@/components/store/store-image";
import { useCardTilt } from "@/components/store/use-card-tilt";
import { fetchWithRetry } from "@/lib/fetch-client";
import {
  formatPrice,
  formatCategoryDisplayName,
  getProductHref,
  products as sampleProducts,
  type StoreProduct,
} from "@/lib/store-data";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function mapFeaturedProduct(value: unknown): StoreProduct | null {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.sku !== "string" ||
    typeof value.name !== "string" ||
    typeof value.slug !== "string" ||
    typeof value.description !== "string" ||
    typeof value.pricePaise !== "number" ||
    typeof value.stock !== "number" ||
    typeof value.featured !== "boolean" ||
    !isRecord(value.category) ||
    typeof value.category.name !== "string" ||
    typeof value.category.slug !== "string"
  ) {
    return null;
  }

  const images = Array.isArray(value.images)
    ? value.images.filter(
        (image): image is { url: string; altText: string } =>
          isRecord(image) &&
          typeof image.url === "string" &&
          typeof image.altText === "string",
      )
    : [];

  return {
    id: value.id,
    sku: value.sku,
    name: value.name,
    slug: value.slug,
    description: value.description,
    pricePaise: value.pricePaise,
    compareAtPricePaise:
      typeof value.compareAtPricePaise === "number"
        ? value.compareAtPricePaise
        : undefined,
    stock: value.stock,
    featured: value.featured,
    categorySlug: value.category.slug,
    categoryName: formatCategoryDisplayName(value.category.name),
    image: images[0]?.url ?? "/products/bead-object.svg",
    imageAlt: images[0]?.altText ?? `${formatCategoryDisplayName(value.category.name)} product image`,
    images,
  };
}

export function CartRecommendations({
  excludeIds,
  onAdd,
}: {
  excludeIds: Set<string>;
  onAdd: (product: StoreProduct) => void;
}) {
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const tiltHandlers = useCardTilt();

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const response = await fetchWithRetry(
          "/api/products?sort=featured&limit=8",
          { cache: "no-store", signal: controller.signal },
        );
        if (response.status === 503) {
          if (!controller.signal.aborted) {
            setProducts(sampleProducts.filter((product) => product.stock > 0));
          }
          return;
        }
        if (!response.ok) return;
        const body: unknown = await response.json();
        if (!isRecord(body) || !Array.isArray(body.products)) return;
        const parsed = body.products
          .map(mapFeaturedProduct)
          .filter(
            (product): product is StoreProduct =>
              product !== null && product.stock > 0,
          );
        if (!controller.signal.aborted) {
          setProducts(parsed);
        }
      } catch {
        // Optional recommendations fail silently without disrupting cart operations.
      }
    }

    void load();
    return () => controller.abort();
  }, []);

  const visible = products
    .filter((product) => !excludeIds.has(product.id))
    .slice(0, 6);

  if (visible.length === 0) return null;

  return (
    <section
      aria-labelledby="cart-also-like-heading"
      className="cart-also-like"
    >
      <div className="cart-also-like__header">
        <p className="section-kicker">Featured pieces</p>
        <h2 id="cart-also-like-heading">You may also like</h2>
      </div>
      <div className="cart-also-like__track">
        {visible.map((product) => (
          <article className="product-card cart-also-like__card" key={product.id}>
            <div className="cart-also-like__media" {...tiltHandlers}>
              <Link
                aria-label={`View ${product.name}`}
                className="cart-also-like__image"
                href={getProductHref(product)}
              >
                <StoreImage
                  alt={product.imageAlt}
                  fill
                  sizes="(min-width: 700px) 200px, 46vw"
                  src={product.image}
                />
              </Link>
            </div>
            <div className="cart-also-like__body">
              <p className="cart-also-like__category">{product.categoryName}</p>
              <Link className="cart-also-like__name" href={getProductHref(product)}>
                {product.name}
              </Link>
              <div className="cart-also-like__footer">
                <span className="cart-also-like__price">
                  {formatPrice(product.pricePaise)}
                </span>
                <button
                  aria-label={`Add ${product.name} to bag`}
                  className="cart-also-like__add"
                  onClick={() => onAdd(product)}
                  type="button"
                >
                  Add
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
