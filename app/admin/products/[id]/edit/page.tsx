import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ProductEditForm } from "@/components/admin/product-edit-form";
import { prisma } from "@/lib/prisma";
import { parseStoredProductTags } from "@/lib/catalog";

export const metadata = {
  title: "Edit product",
  robots: { index: false, follow: false },
};

export const instant = false;

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;
  const [product, categories] = await prisma.$transaction([
    prisma.product.findUnique({
      where: { id },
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
        isActive: true,
        featured: true,
        images: {
          orderBy: { position: "asc" },
          select: { id: true, url: true, altText: true },
        },
      },
    }),
    prisma.category.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, isActive: true },
    }),
  ]);
  if (!product) notFound();

  return (
    <ProductEditForm
      categories={categories}
    product={{
      ...product,
      categoryIds: product.productCategories.map((item) => item.categoryId),
      tags: parseStoredProductTags(product.tags),
    }}
    />
  );
}
