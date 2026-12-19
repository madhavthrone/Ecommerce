import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ProductForm } from "@/components/admin/product-form";
import { createCopySku } from "@/lib/admin-validation";
import { prisma } from "@/lib/prisma";
import { parseStoredProductTags } from "@/lib/catalog";

export const metadata = { title: "Add product" };
export const instant = false;

export default async function NewProductPage({
  searchParams,
}: {
  searchParams: Promise<{ copy?: string | string[] }>;
}) {
  await connection();
  const params = await searchParams;
  const copyId = Array.isArray(params.copy) ? params.copy[0] : params.copy;
  const [sourceProduct, categories, existingSkus] = await Promise.all([
    copyId
      ? prisma.product.findUnique({
          where: { id: copyId },
          select: {
            id: true,
            name: true,
            sku: true,
            slug: true,
            description: true,
            shortDescription: true,
            weight: true,
            dimensions: true,
            countryOfOrigin: true,
            hsnCode: true,
            gstRatePercent: true,
            metaTitle: true,
            metaDescription: true,
            tags: true,
            pricePaise: true,
            compareAtPricePaise: true,
            stock: true,
            categoryId: true,
            productCategories: { select: { categoryId: true } },
            featured: true,
            images: {
              orderBy: { position: "asc" },
              select: { id: true, url: true, altText: true },
            },
          },
        })
      : Promise.resolve(null),
    prisma.category.findMany({
      where: copyId ? undefined : { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, isActive: true },
    }),
    copyId
      ? prisma.product.findMany({ select: { sku: true } })
      : Promise.resolve([]),
  ]);
  if (copyId && !sourceProduct) notFound();

  const initialProduct = sourceProduct
    ? {
        ...sourceProduct,
        slug: "",
        metaTitle: "",
        metaDescription: "",
        categoryIds: sourceProduct.productCategories.map((item) => item.categoryId),
        tags: parseStoredProductTags(sourceProduct.tags),
        copySourceProductId: sourceProduct.id,
        sku: createCopySku(
          sourceProduct.sku ?? sourceProduct.slug,
          existingSkus.flatMap((product) => product.sku ? [product.sku] : []),
        ),
      }
    : undefined;

  return (
    <ProductForm
      categories={categories}
      initialProduct={initialProduct}
      key={copyId ?? "new-product"}
    />
  );
}
