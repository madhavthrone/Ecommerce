import { z } from "zod";
import {
  getStoreProductBySku,
  listStoreCategories,
  listStoreProducts,
} from "@/lib/catalog";
import type { StoreProduct } from "@/lib/store-data";

export { publicCatalogTools } from "@/lib/agent-catalog-tool-definitions";

const searchInputSchema = z
  .object({
    query: z.string().trim().max(100).optional(),
    categorySlug: z.string().trim().max(100).optional(),
    limit: z.number().int().min(1).max(24).default(12),
  })
  .strict();

const categoryInputSchema = z.object({}).strict();
const productInputSchema = z
  .object({ sku: z.string().trim().min(1).max(100) })
  .strict();

function toPublicProduct(product: StoreProduct, siteOrigin: string) {
  return {
    sku: product.sku,
    name: product.name,
    description: product.description,
    category: product.categoryName,
    pricePaise: product.pricePaise,
    currency: "INR",
    available: product.stock > 0,
    url: new URL(`/product/${encodeURIComponent(product.slug)}`, siteOrigin).toString(),
    image: new URL(product.image, siteOrigin).toString(),
  };
}

export async function executePublicCatalogTool(
  name: string,
  input: unknown,
  siteOrigin: string,
): Promise<unknown> {
  if (name === "search_products") {
    const parsed = searchInputSchema.safeParse(input);
    if (!parsed.success) throw new Error("Invalid search_products arguments.");

    const products = await listStoreProducts({
      search: parsed.data.query,
      categorySlug: parsed.data.categorySlug,
      limit: parsed.data.limit,
    });
    return { products: products.map((product) => toPublicProduct(product, siteOrigin)) };
  }

  if (name === "list_categories") {
    const parsed = categoryInputSchema.safeParse(input);
    if (!parsed.success) throw new Error("Invalid list_categories arguments.");

    const categories = await listStoreCategories();
    return {
      categories: categories.map((category) => ({
        name: category.name,
        slug: category.slug,
        description: category.description,
        productCount: category.productCount ?? 0,
        url: new URL(`/category/${encodeURIComponent(category.slug)}`, siteOrigin).toString(),
      })),
    };
  }

  if (name === "get_product") {
    const parsed = productInputSchema.safeParse(input);
    if (!parsed.success) throw new Error("Invalid get_product arguments.");

    const product = await getStoreProductBySku(parsed.data.sku);
    return {
      product: product ? toPublicProduct(product, siteOrigin) : null,
    };
  }

  throw new Error("Unknown catalogue tool.");
}
