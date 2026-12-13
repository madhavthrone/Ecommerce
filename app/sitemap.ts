import type { MetadataRoute } from "next";
import { listStoreCategories, listStoreProducts } from "@/lib/catalog";
import { getSiteOrigin } from "@/lib/site-url";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = getSiteOrigin();
  const [categories, products] = await Promise.all([
    listStoreCategories(),
    listStoreProducts(),
  ]);

  return [
    { url: `${origin}/`, changeFrequency: "daily", priority: 1 },
    { url: `${origin}/categories`, changeFrequency: "weekly", priority: 0.7 },
    { url: `${origin}/about`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${origin}/contact`, changeFrequency: "monthly", priority: 0.5 },
    ...categories
      .filter((category) => category.productCount !== 0)
      .map((category) => ({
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
