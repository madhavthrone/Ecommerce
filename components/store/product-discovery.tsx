"use client";

import { useEffect, useState } from "react";
import { ProductGrid } from "@/components/store/product-grid";
import { ProductCarousel } from "@/components/store/product-carousel";
import { fetchWithRetry } from "@/lib/fetch-client";
import {
  formatCategoryDisplayName,
  getProductBySlug,
  type StoreProduct,
} from "@/lib/store-data";
import { useRecentlyViewed } from "@/components/store/recently-viewed-provider";

function mapProduct(data: Record<string, unknown>): StoreProduct | null {
  if (
    typeof data.id !== "string" ||
    typeof data.sku !== "string" ||
    typeof data.name !== "string" ||
    typeof data.slug !== "string" ||
    typeof data.description !== "string" ||
    typeof data.pricePaise !== "number" ||
    typeof data.stock !== "number" ||
    typeof data.featured !== "boolean" ||
    typeof data.category !== "object" ||
    data.category === null ||
    !("name" in data.category) ||
    !("slug" in data.category) ||
    typeof data.category.name !== "string" ||
    typeof data.category.slug !== "string"
  ) {
    return null;
  }
  const images = Array.isArray(data.images)
    ? data.images.filter(
        (image): image is { url: string; altText: string } =>
          typeof image === "object" &&
          image !== null &&
          "url" in image &&
          "altText" in image &&
          typeof image.url === "string" &&
          typeof image.altText === "string",
      )
    : [];
  const firstImage = images[0];
  return {
    id: data.id,
    sku: data.sku,
    name: data.name,
    slug: data.slug,
    description: data.description,
    pricePaise: data.pricePaise,
    compareAtPricePaise:
      typeof data.compareAtPricePaise === "number"
        ? data.compareAtPricePaise
        : undefined,
    stock: data.stock,
    featured: data.featured,
    categorySlug: data.category.slug,
    categoryName: formatCategoryDisplayName(data.category.name),
    image: firstImage?.url ?? "/products/bead-object.svg",
    imageAlt: firstImage?.altText ?? `${formatCategoryDisplayName(data.category.name)} product image`,
    images,
  };
}

export function ProductDiscovery({
  currentSlug,
  recommendations,
  complementary,
}: {
  currentSlug: string;
  recommendations: StoreProduct[];
  complementary: StoreProduct[];
}) {
  const { slugs } = useRecentlyViewed();
  const [recentResult, setRecentResult] = useState<{
    key: string;
    products: StoreProduct[];
  } | null>(null);
  const [errorResult, setErrorResult] = useState<{ key: string; error: string } | null>(
    null,
  );

  useEffect(() => {
    const recentSlugs = slugs
      .filter((slug) => slug !== currentSlug)
      .slice(0, 4);
    if (!recentSlugs.length) return;
    const key = `${currentSlug}:${recentSlugs.join(",")}`;

    const controller = new AbortController();
    async function loadRecentProducts() {
      try {
        const loaded = await Promise.all(
          recentSlugs.map(async (slug) => {
            const response = await fetchWithRetry(
              `/api/products/${encodeURIComponent(slug)}`,
              { signal: controller.signal },
            );
            if (response.status === 404) return null;
            if (response.status === 503) return getProductBySlug(slug) ?? null;
            if (!response.ok) {
              throw new Error("Could not load recently viewed products.");
            }
            const body: unknown = await response.json();
            if (
              typeof body !== "object" ||
              body === null ||
              !("product" in body) ||
              typeof body.product !== "object" ||
              body.product === null
            ) {
              throw new Error("Recently viewed product data was not valid.");
            }
            return mapProduct(body.product as Record<string, unknown>);
          }),
        );
        setRecentResult({
          key,
          products: loaded.filter(
            (product): product is StoreProduct => product !== null,
          ),
        });
        setErrorResult(null);
      } catch (reason) {
        if (controller.signal.aborted) return;
        setErrorResult({
          key,
          error:
            reason instanceof Error
              ? reason.message
              : "Could not load recently viewed products.",
        });
      }
    }

    void loadRecentProducts();
    return () => controller.abort();
  }, [currentSlug, slugs]);

  const visibleRecommendations = recommendations
    .filter((product) => product.slug !== currentSlug)
    .slice(0, 4);
  const visibleComplementary = complementary
    .filter(
      (product, index, list) =>
        product.slug !== currentSlug &&
        list.findIndex((item) => item.slug === product.slug) === index,
    )
    .slice(0, 4);
  const recentSlugsKey = `${currentSlug}:${slugs
    .filter((slug) => slug !== currentSlug)
    .slice(0, 4)
    .join(",")}`;
  const recentProducts =
    recentResult?.key === recentSlugsKey ? recentResult.products : [];
  const error =
    errorResult?.key === recentSlugsKey ? errorResult.error : "";

  return (
    <div className="product-discovery">
      {error ? <p className="account-message" role="status">{error}</p> : null}
      {visibleRecommendations.length ? (
        <section className="discovery-section discovery-section--pinboard" aria-labelledby="recommendations-title">
          <div className="discovery-section__heading">
            <div>
              <p className="section-kicker">From the same collection</p>
              <h2 id="recommendations-title">More to explore</h2>
            </div>
          </div>
          <ProductCarousel
            label="More from this collection"
            products={visibleRecommendations}
          />
        </section>
      ) : null}
      {visibleComplementary.length ? (
        <section
          aria-labelledby="pairing-title"
          className="discovery-section discovery-section--pairing discovery-section--pinboard"
        >
          <div className="discovery-section__heading">
            <div>
              <p className="section-kicker">Explore across collections</p>
              <h2 id="pairing-title">Pairing ideas</h2>
              <p className="discovery-section__note">
                A few more pieces to explore. Prices are listed separately.
              </p>
            </div>
          </div>
          <ProductGrid items={visibleComplementary} />
        </section>
      ) : null}
      {recentProducts.length ? (
        <section className="discovery-section discovery-section--pinboard" aria-labelledby="recent-title">
          <div className="discovery-section__heading">
            <div>
              <p className="section-kicker">Pick up where you left off</p>
              <h2 id="recent-title">Recently viewed</h2>
            </div>
          </div>
          <ProductGrid items={recentProducts} />
        </section>
      ) : null}
    </div>
  );
}
