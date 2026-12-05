import { connection } from "next/server";
import { ProductForm } from "@/components/admin/product-form";
import { prisma } from "@/lib/prisma";

export const metadata = { title: "Add product" };
export const instant = false;

export default async function NewProductPage() {
  await connection();
  const categories = await prisma.category.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

  return <ProductForm categories={categories} />;
}
