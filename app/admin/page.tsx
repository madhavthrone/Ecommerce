import { connection } from "next/server";
import { AdminDashboard } from "@/components/admin/admin-dashboard";
import {
  adminAttentionOrderWhere,
  adminPendingReviewWhere,
  adminPendingServiceRequestWhere,
} from "@/lib/admin-notification-filters";
import { prisma } from "@/lib/prisma";
import { getStoreSettings } from "@/lib/store-settings";

export const metadata = {
  title: "Store management",
  robots: { index: false, follow: false },
};

export const instant = false;

export default async function AdminPage() {
  await connection();
  const { lowStockThreshold } = await getStoreSettings();
  const [
    categoryCount,
    activeProducts,
    draftProducts,
    lowStockProducts,
    outOfStockProducts,
    ordersNeedingAttention,
    pendingReviews,
    pendingRequests,
    recentProducts,
    recentOrders,
  ] = await prisma.$transaction([
    prisma.category.count({ where: { isActive: true } }),
    prisma.product.count({ where: { isActive: true } }),
    prisma.product.count({ where: { isActive: false } }),
    prisma.product.count({
      where: {
        isActive: true,
        stock: { gt: 0, lte: lowStockThreshold },
      },
    }),
    prisma.product.count({ where: { isActive: true, stock: 0 } }),
    prisma.order.count({ where: adminAttentionOrderWhere }),
    prisma.productReview.count({ where: adminPendingReviewWhere }),
    prisma.orderServiceRequest.count({
      where: adminPendingServiceRequestWhere,
    }),
    prisma.product.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        name: true,
        sku: true,
        slug: true,
        isActive: true,
        createdAt: true,
      },
    }),
    prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        publicReference: true,
        status: true,
        totalPaise: true,
        createdAt: true,
      },
    }),
  ]);

  return (
    <AdminDashboard
      categoryCount={categoryCount}
      activeProducts={activeProducts}
      draftProducts={draftProducts}
      lowStockProducts={lowStockProducts}
      lowStockThreshold={lowStockThreshold}
      outOfStockProducts={outOfStockProducts}
      ordersNeedingAttention={ordersNeedingAttention}
      pendingReviews={pendingReviews}
      pendingRequests={pendingRequests}
      recentProducts={recentProducts}
      recentOrders={recentOrders}
    />
  );
}
