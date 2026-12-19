import type { MetadataRoute } from "next";
import { listStoreCategories, listStoreProducts } from "@/lib/catalog";
import { getSiteOrigin } from "@/lib/site-url";

const generatedAt = new Date();

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = getSiteOrigin();
  const [categories, products] = await Promise.all([
    listStoreCategories(),
    listStoreProducts(),
  ]);

  return [
    {
      url: `${origin}/`,
      lastModified: generatedAt,
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${origin}/categories`,
      lastModified: generatedAt,
      changeFrequency: "weekly",
      priority: 0.7,
    },
    {
      url: `${origin}/about`,
      lastModified: generatedAt,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${origin}/contact`,
      lastModified: generatedAt,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    ...categories
      .filter((category) => category.productCount !== 0)
      .map((category) => ({
        url: `${origin}/category/${encodeURIComponent(category.slug)}`,
        lastModified: category.updatedAt ?? generatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.8,
      })),
    ...products.map((product) => ({
      url: `${origin}/product/${encodeURIComponent(product.slug)}`,
      lastModified: product.updatedAt ?? generatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ];
}
