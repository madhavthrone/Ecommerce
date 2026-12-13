import { z } from "zod";
import {
  getStoreProductBySku,
  listStoreCategories,
  listStoreProducts,
} from "@/lib/catalog";
import type { StoreProduct } from "@/lib/store-data";

export const publicCatalogTools = [
  {
    name: "search_products",
    description:
      "Search the public Tulsimalas catalogue. Returns published product names, descriptions, prices, availability, and product links. Read-only.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Words to search for." },
        categorySlug: {
          type: "string",
          description: "Optional category slug to filter by.",
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 24,
          description: "Maximum number of products to return.",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "list_categories",
    description: "List active public product categories. Read-only.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: "get_product",
    description:
      "Get a published product by SKU, including its current price and availability. Read-only.",
    inputSchema: {
      type: "object",
      properties: {
        sku: { type: "string", description: "The product SKU." },
      },
      required: ["sku"],
      additionalProperties: false,
    },
  },
] as const;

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
    url: new URL(`/product/${encodeURIComponent(product.sku)}`, siteOrigin).toString(),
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
