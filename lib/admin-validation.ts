import { z } from "zod";
import { parseProductTags } from "./product-tags.ts";
export { createSlug } from "./slug.ts";

const slugSchema = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

const productSkuPattern = /^[A-Za-z0-9][A-Za-z0-9._-]*(?:\(\d+\))?$/;
const gstRateSchema = z.union([
  z.literal(0),
  z.literal(3),
  z.literal(5),
  z.literal(18),
]);
const localUploadedImagePattern = /^\/uploads\/[a-f0-9-]+\.(jpg|png|webp)$/;
const apiUploadedImagePattern = /^\/api\/uploads\/[a-f0-9-]+\.(jpg|png|webp)$/;

function isUploadedImageUrl(value: string) {
  return (
    localUploadedImagePattern.test(value) ||
    apiUploadedImagePattern.test(value)
  );
}

const uploadedImageUrlSchema = z.string().refine(isUploadedImageUrl, {
  message: "Upload a valid category image.",
});

export const categoryInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter a category name.")
    .max(100, "Category name must be 100 characters or fewer."),
  description: z
    .string()
    .trim()
    .max(1000, "Description must be 1,000 characters or fewer.")
    .default(""),
  imageUrl: uploadedImageUrlSchema,
  showOnHome: z.boolean().default(false),
});

export const categoryUpdateSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Enter a category name.")
      .max(100, "Category name must be 100 characters or fewer.")
      .optional(),
    description: z
      .string()
      .trim()
      .max(1000, "Description must be 1,000 characters or fewer.")
      .optional(),
    imageUrl: uploadedImageUrlSchema.optional(),
    showOnHome: z.boolean().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one category field is required.",
  });

const uploadedProductImagePathPattern =
  /^\/(?:uploads|api\/uploads)\/[a-f0-9-]+\.(?:jpg|png|webp)$/;

const productImageSchema = z.object({
  url: z
    .string()
    .trim()
    .min(1, "Choose a product image.")
    .max(2048, "Product image paths must be 2,048 characters or fewer."),
  altText: z
    .string()
    .trim()
    .max(300, "Image description must be 300 characters or fewer."),
});

const productTagsTextSchema = z
  .string()
  .trim()
  .max(800, "Tags must be 800 characters or fewer.");
const normalizedProductTagsSchema = z
  .array(z.string().max(50, "Each product tag must be 50 characters or fewer."))
  .max(20, "Use no more than 20 product tags.");
const productTagsSchema = productTagsTextSchema
  .transform(parseProductTags)
  .pipe(normalizedProductTagsSchema);
const productTagsWithDefaultSchema = productTagsTextSchema
  .default("")
  .transform(parseProductTags)
  .pipe(normalizedProductTagsSchema);

export const productInputSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Enter a product name.")
      .max(160, "Product name must be 160 characters or fewer."),
    sku: z
      .string()
      .trim()
      .min(1, "Enter a unique SKU.")
      .max(80, "SKU must be 80 characters or fewer.")
      .regex(
        productSkuPattern,
        "SKU must start with a letter or number and may end with a numeric copy suffix in parentheses.",
      ),
    slug: slugSchema.optional(),
    description: z
      .string()
      .trim()
      .max(10000, "Description must be 10,000 characters or fewer.")
      .default(""),
    shortDescription: z.string().trim().max(500).default(""),
    weight: z.string().trim().max(50).default(""),
    dimensions: z.string().trim().max(100).default(""),
    countryOfOrigin: z.string().trim().max(100).default(""),
    hsnCode: z.string().trim().max(20).default(""),
    gstRatePercent: gstRateSchema.default(0),
    metaTitle: z.string().trim().max(60).default(""),
    metaDescription: z.string().trim().max(160).default(""),
    tags: productTagsWithDefaultSchema,
    copySourceProductId: z.string().trim().min(1).max(100).optional(),
    pricePaise: z
      .number({ error: "Enter a valid price." })
      .int("Price must be a whole number of paise.")
      .positive("Price must be greater than zero.")
      .max(100_000_000, "Price exceeds the maximum allowed amount."),
    compareAtPricePaise: z
      .number({ error: "Enter a valid MRP." })
      .int("MRP must be a whole number of paise.")
      .positive("MRP must be greater than zero.")
      .max(100_000_000, "MRP exceeds the maximum allowed amount.")
      .nullable()
      .optional(),
    stock: z
      .number({ error: "Enter a valid stock count." })
      .int("Stock must be a whole number.")
      .min(0, "Stock cannot be negative.")
      .max(1_000_000, "Stock cannot exceed 1,000,000."),
    categoryId: z.string().trim().min(1, "Choose a category."),
    categoryIds: z
      .array(z.string().trim().min(1, "Choose a valid category."))
      .min(1, "Choose at least one category.")
      .optional(),
    images: z
      .array(productImageSchema)
      .min(1, "Add at least one product image.")
      .max(8, "Use no more than 8 product images."),
    featured: z.boolean().default(false),
    isActive: z.boolean().default(false),
  })
  .refine(
    (value) =>
      value.compareAtPricePaise === null ||
      value.compareAtPricePaise === undefined ||
      value.compareAtPricePaise >= value.pricePaise,
    {
      message: "MRP must be greater than or equal to the selling price.",
      path: ["compareAtPricePaise"],
    },
  );

export const productUpdateSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Enter a product name.")
      .max(160, "Product name must be 160 characters or fewer.")
      .optional(),
    sku: z
      .string()
      .trim()
      .min(1, "Enter a unique SKU.")
      .max(80, "SKU must be 80 characters or fewer.")
      .regex(
        productSkuPattern,
        "SKU must start with a letter or number and may end with a numeric copy suffix in parentheses.",
      )
      .optional(),
    slug: slugSchema.optional(),
    description: z
      .string()
      .trim()
      .max(10000, "Description must be 10,000 characters or fewer.")
      .optional(),
    shortDescription: z.string().trim().max(500).optional(),
    weight: z.string().trim().max(50).optional(),
    dimensions: z.string().trim().max(100).optional(),
    countryOfOrigin: z.string().trim().max(100).optional(),
    hsnCode: z.string().trim().max(20).optional(),
    gstRatePercent: gstRateSchema.optional(),
    metaTitle: z.string().trim().max(60).optional(),
    metaDescription: z.string().trim().max(160).optional(),
    tags: productTagsSchema.optional(),
    pricePaise: z
      .number({ error: "Enter a valid price." })
      .int("Price must be a whole number of paise.")
      .positive("Price must be greater than zero.")
      .max(100_000_000, "Price exceeds the maximum allowed amount.")
      .optional(),
    compareAtPricePaise: z
      .number({ error: "Enter a valid MRP." })
      .int("MRP must be a whole number of paise.")
      .positive("MRP must be greater than zero.")
      .max(100_000_000, "MRP exceeds the maximum allowed amount.")
      .nullable()
      .optional(),
    stock: z
      .number({ error: "Enter a valid stock count." })
      .int("Stock must be a whole number.")
      .min(0, "Stock cannot be negative.")
      .max(1_000_000, "Stock cannot exceed 1,000,000.")
      .optional(),
    categoryId: z.string().trim().min(1, "Choose a category.").optional(),
    categoryIds: z
      .array(z.string().trim().min(1, "Choose a valid category."))
      .min(1, "Choose at least one category.")
      .optional(),
    images: z
      .array(productImageSchema)
      .min(1, "Keep at least one product image.")
      .max(8, "Use no more than 8 product images.")
      .optional(),
    featured: z.boolean().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one product field is required.",
  })
  .refine(
    (value) =>
      value.compareAtPricePaise === null ||
      value.compareAtPricePaise === undefined ||
      value.pricePaise === undefined ||
      value.compareAtPricePaise >= value.pricePaise,
    {
      message: "MRP must be greater than or equal to the selling price.",
      path: ["compareAtPricePaise"],
    },
  );

export function findUnapprovedProductImageIndexes(
  images: { url: string }[],
  reusableImageUrls: Iterable<string> = [],
) {
  const reusableUrls = new Set(reusableImageUrls);
  return images.flatMap((image, index) =>
    uploadedProductImagePathPattern.test(image.url) ||
    reusableUrls.has(image.url)
      ? []
      : [index],
  );
}

export function formatZodFieldErrors(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (key && !fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  return fieldErrors;
}

export function createCopySku(sourceSku: string, existingSkus: Iterable<string>) {
  const baseSku = (sourceSku.trim() || "PRODUCT").replace(/\(\d+\)$/, "");
  const existing = new Set(
    Array.from(existingSkus, (sku) => sku.toLocaleUpperCase()),
  );

  for (let suffix = 1; suffix <= 999_999; suffix += 1) {
    const suffixText = `(${suffix})`;
    const candidate = `${baseSku.slice(0, 80 - suffixText.length)}${suffixText}`;
    if (!existing.has(candidate.toLocaleUpperCase())) return candidate;
  }

  throw new Error("Could not generate an available product SKU.");
}

export function validateSlug(value: string) {
  return slugSchema.safeParse(value);
}
