import { connection } from "next/server";
import { ProductList } from "@/components/admin/product-list";
import { prisma } from "@/lib/prisma";
import { parseStoredProductTags } from "@/lib/catalog";

export const metadata = { title: "Products" };
export const instant = false;

export default async function AdminProductsPage() {
  await connection();
  const [products, categories] = await prisma.$transaction([
    prisma.product.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        slug: true,
        sku: true,
        tags: true,
        pricePaise: true,
        compareAtPricePaise: true,
        stock: true,
        isActive: true,
        featured: true,
        categoryId: true,
        category: { select: { name: true } },
        productCategories: { select: { categoryId: true } },
        images: {
          orderBy: { position: "asc" },
          select: { id: true, url: true, altText: true },
        },
      },
    }),
    prisma.category.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  return (
    <ProductList
      categories={categories}
      initialProducts={products.map((product) => ({
        ...product,
        categoryIds: product.productCategories.map((item) => item.categoryId),
        tags: parseStoredProductTags(product.tags),
      }))}
    />
  );
}
