import type { MetadataRoute } from "next";
import { listStoreCategories, listStoreProducts } from "@/lib/catalog";

function getSiteOrigin() {
  const configured =
    process.env.NEXT_PUBLIcxC_SITE_URL ?? process.env.BETTER_AUTH_URL;
  if (!configured) return "http://localhost:3000";
  try {
    return new URL(configured).origin;
  } catch {
    return "http://localhost:3000";
  }
}

const policyPaths = [
  "privacy-policy",
  "shipping-policy",
  "returns-refunds",
  "terms-and-conditions",
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = getSiteOrigin();
  const [categories, products] = await Promise.all([
    listStoreCategories().catch(() => []),
    listStoreProducts().catch(() => []),
  ]);

  return [
    { url: `${origin}/`, changeFrequency: "daily", priority: 1 },
    { url: `${origin}/categories`, changeFrequency: "weekly", priority: 0.7 },
    { url: `${origin}/search`, changeFrequency: "weekly", priority: 0.5 },
    ...policyPaths.map((path) => ({
      url: `${origin}/${path}`,
      changeFrequency: "yearly" as const,
      priority: 0.3,
    })),
    ...categories.map((category) => ({
      url: `${origin}/category/${encodeURIComponent(category.slug)}`,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...products.map((product) => ({
      url: `${origin}/product/${encodeURIComponent(product.sku)}`,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ];
}
