import assert from "node:assert/strict";
import test from "node:test";
import { createProductStructuredData, serializeJsonLd } from "../lib/structured-data.ts";
import type { StoreProduct } from "../lib/store-data.ts";

const product: StoreProduct = {
  id: "product-1",
  sku: "SAMPLE-001",
  name: "Tulsi Mala",
  slug: "tulsi-mala",
  categorySlug: "malas",
  categoryName: "Japa Malas",
  description: "A sample product description.",
  pricePaise: 129900,
  stock: 2,
  image: "/products/tulsi-mala.svg",
  imageAlt: "Sample mala illustration",
  featured: false,
};

test("product structured data uses the published product price and canonical URL", () => {
  const data = createProductStructuredData(product, "https://store.example");

  assert.equal(data["@type"], "Product");
  assert.equal(data.sku, "SAMPLE-001");
  assert.equal(data.image, "https://store.example/products/tulsi-mala.svg");
  assert.deepEqual(data.offers, {
    "@type": "Offer",
    url: "https://store.example/product/tulsi-mala",
    priceCurrency: "INR",
    price: "1299.00",
    availability: "https://schema.org/InStock",
  });
});

test("product structured data reports sold-out stock without exposing its quantity", () => {
  const data = createProductStructuredData(
    { ...product, stock: 0 },
    "https://store.example",
  );

  assert.equal(data.offers.availability, "https://schema.org/OutOfStock");
  assert.equal("inventoryLevel" in data.offers, false);
});

test("JSON-LD serialization prevents embedded HTML from closing its script element", () => {
  const serialized = serializeJsonLd({
    name: "</script><script>alert(1)</script>",
  });

  assert.doesNotMatch(serialized, /<\/script/i);
  assert.equal(JSON.parse(serialized).name, "</script><script>alert(1)</script>");
});

test("product structured data includes approved aggregate rating only when reviews exist", () => {
  const withReviews = createProductStructuredData(
    product,
    "https://store.example",
    { total: 3, averageRating: 4.3 },
  );
  assert.deepEqual(withReviews.aggregateRating, {
    "@type": "AggregateRating",
    ratingValue: "4.3",
    ratingCount: 3,
    bestRating: "5",
    worstRating: "1",
  });

  const withoutReviews = createProductStructuredData(
    product,
    "https://store.example",
    { total: 0, averageRating: null },
  );
  assert.equal("aggregateRating" in withoutReviews, false);
});
