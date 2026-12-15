"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useCart } from "@/components/store/cart-provider";
import { StoreImage } from "@/components/store/store-image";
import { fetchWithRetry } from "@/lib/fetch-client";
import {
  formatCategoryDisplayName,
  formatPrice,
  getProductHref,
  type StoreProduct,
} from "@/lib/store-data";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function mapProduct(value: unknown): StoreProduct | null {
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

function parseFeaturedProducts(value: unknown): StoreProduct[] | null {
  if (!isRecord(value) || !Array.isArray(value.products)) return null;
  const products = value.products.map(mapProduct);
  if (products.some((product) => product === null)) return null;
  return products.filter(
    (product): product is StoreProduct => product !== null && product.featured,
  );
}

export function CartEmptyState() {
  const { addItem } = useCart();
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [suggestionError, setSuggestionError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadFeaturedProducts() {
      try {
        const response = await fetchWithRetry(
          "/api/products?sort=featured&limit=6",
          { cache: "no-store", signal: controller.signal },
        );
        if (!response.ok) {
          throw new Error("Featured products could not be loaded.");
        }
        const featured = parseFeaturedProducts(await response.json());
        if (!featured) {
          throw new Error("Featured product data was invalid.");
        }
        if (!controller.signal.aborted) {
          setProducts(featured.filter((product) => product.stock > 0).slice(0, 3));
        }
      } catch (reason) {
        if (controller.signal.aborted) return;
        setSuggestionError(
          reason instanceof Error
            ? reason.message
            : "Featured products could not be loaded.",
        );
      }
    }

    void loadFeaturedProducts();
    return () => controller.abort();
  }, []);

  return (
    <div className="cart-empty">
      <div aria-hidden="true" className="cart-empty__ring">
        <svg viewBox="0 0 180 120" fill="none">
          <ellipse cx="90" cy="68" rx="56" ry="25" />
          {Array.from({ length: 13 }, (_, index) => {
            const angle = (index / 13) * Math.PI * 2;
            return (
              <circle
                cx={90 + Math.cos(angle) * 56}
                cy={68 + Math.sin(angle) * 25}
                key={index}
                r="4.3"
              />
            );
          })}
        </svg>
      </div>
      <p className="section-kicker">Your bag</p>
      <h1 tabIndex={-1}>Your bag is empty.</h1>
      <p className="cart-empty__copy">
        Take a moment, explore the collection, and find what feels right to you.
      </p>
      <Link className="cart-empty__continue" href="/">
        Continue exploring <span aria-hidden="true">↗</span>
      </Link>
      {products.length ? (
        <section aria-labelledby="cart-empty-suggestions" className="cart-suggestions">
          <div className="cart-suggestions__heading">
            <p className="section-kicker">A place to begin</p>
            <h2 id="cart-empty-suggestions">A few pieces to explore</h2>
          </div>
          <div className="cart-suggestions__grid">
            {products.slice(0, 3).map((product) => (
              <article className="cart-suggestion" key={product.id}>
                <Link
                  aria-label={`View ${product.name}`}
                  className="cart-suggestion__image"
                  href={getProductHref(product)}
                >
                  <StoreImage
                    alt={product.imageAlt}
                    fill
                    sizes="(min-width: 700px) 180px, 42vw"
                    src={product.image}
                  />
                </Link>
                <p className="cart-suggestion__category">{product.categoryName}</p>
                <Link
                  className="cart-suggestion__name"
                  href={getProductHref(product)}
                >
                  {product.name}
                </Link>
                <div className="cart-suggestion__bottom">
                  <span>{formatPrice(product.pricePaise)}</span>
                  <button
                    disabled={product.stock < 1}
                    onClick={() =>
                      addItem(product, 1, { openDrawer: false })
                    }
                    type="button"
                  >
                    {product.stock > 0 ? "Add" : "Unavailable"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : suggestionError ? (
        <p className="cart-suggestions__error" role="status">
          {suggestionError}
        </p>
      ) : null}
    </div>
  );
}
