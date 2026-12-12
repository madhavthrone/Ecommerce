import { connection } from "next/server";
import { CategoryManager } from "@/components/admin/category-manager";
import { prisma } from "@/lib/prisma";

export const metadata = { title: "Categories" };
export const instant = false;

export default async function AdminCategoriesPage() {
  await connection();
  const categories = await prisma.category.findMany({
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      imageUrl: true,
      isActive: true,
      showOnHome: true,
      _count: { select: { products: true } },
    },
  });

  return <CategoryManager initialCategories={categories} />;
}
