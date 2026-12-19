import type { StoreProduct } from "@/lib/store-data";

export function serializeJsonLd(value: Record<string, unknown>): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

export function createProductStructuredData(
  product: StoreProduct,
  siteOrigin: string,
  ratingSummary?: { total: number; averageRating: number | null },
) {
  const image = new URL(product.image, siteOrigin).toString();
  const aggregateRating =
    ratingSummary &&
    ratingSummary.total > 0 &&
    ratingSummary.averageRating !== null
      ? {
          "@type": "AggregateRating",
          ratingValue: ratingSummary.averageRating.toFixed(1),
          ratingCount: ratingSummary.total,
          bestRating: "5",
          worstRating: "1",
        }
      : undefined;

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.shortDescription || product.description,
    sku: product.sku,
    category: product.categoryName,
    image,
    ...(aggregateRating ? { aggregateRating } : {}),
    offers: {
      "@type": "Offer",
      url: new URL(
        `/product/${encodeURIComponent(product.slug)}`,
        siteOrigin,
      ).toString(),
      priceCurrency: "INR",
      price: (product.pricePaise / 100).toFixed(2),
      availability: `https://schema.org/${product.stock > 0 ? "InStock" : "OutOfStock"}`,
    },
  };
}
