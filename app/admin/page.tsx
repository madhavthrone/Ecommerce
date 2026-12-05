import { connection } from "next/server";
import { AdminDashboard } from "@/components/admin/admin-dashboard";
import { prisma } from "@/lib/prisma";

export const metadata = {
  title: "Store management",
  robots: { index: false, follow: false },
};

export const instant = false;

export default async function AdminPage() {
  await connection();
  const [
    categoryCount,
    activeProducts,
    draftProducts,
    lowStockProducts,
    recentProducts,
  ] = await prisma.$transaction([
    prisma.category.count(),
    prisma.product.count({ where: { isActive: true } }),
    prisma.product.count({ where: { isActive: false } }),
    prisma.product.count({ where: { stock: { lte: 5 } } }),
    prisma.product.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        name: true,
        sku: true,
        isActive: true,
      },
    }),
  ]);

  return (
    <AdminDashboard
      categoryCount={categoryCount}
      activeProducts={activeProducts}
      draftProducts={draftProducts}
      lowStockProducts={lowStockProducts}
      recentProducts={recentProducts}
    />
  );
}
