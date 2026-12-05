import { prisma } from "@/lib/prisma";

export async function expirePendingPaymentOrder(
  reference: string,
  userId: string,
) {
  return prisma.$transaction(async (tx) => {
    const orders = await tx.$queryRaw<
      Array<{
        id: string;
        publicReference: string;
        status: string;
        paymentStatus: string;
        paymentProvider: string;
        totalPaise: number;
        inventoryExpiresAt: Date;
        razorpayOrderId: string | null;
      }>
    >`
      SELECT "id", "publicReference", "status", "paymentStatus",
        "paymentProvider", "totalPaise", "inventoryExpiresAt", "razorpayOrderId"
      FROM "Order"
      WHERE "publicReference" = ${reference} AND "userId" = ${userId}
      LIMIT 1
      FOR UPDATE
    `;
    const order = orders[0];
    if (!order) return null;

    if (
      order.status !== "pending_payment" ||
      order.paymentProvider !== "razorpay" ||
      order.inventoryExpiresAt.getTime() > Date.now()
    ) {
      return order;
    }

    const cancelled = await tx.$queryRaw<Array<{ id: string }>>`
      UPDATE "Order"
      SET "status" = 'cancelled', "paymentStatus" = 'expired', "updatedAt" = NOW()
      WHERE "id" = ${order.id}
        AND "status" = 'pending_payment'
        AND "paymentProvider" = 'razorpay'
        AND "inventoryExpiresAt" <= NOW()
      RETURNING "id"
    `;
    if (!cancelled.length) return order;

    const items = await tx.$queryRaw<
      Array<{ productId: string; quantity: number }>
    >`
      SELECT "productId", "quantity"
      FROM "OrderItem"
      WHERE "orderId" = ${order.id} AND "productId" IS NOT NULL
      ORDER BY "productId" ASC
    `;
    for (const item of items) {
      await tx.$executeRaw`
        UPDATE "Product"
        SET "stock" = "stock" + ${item.quantity}, "updatedAt" = NOW()
        WHERE "id" = ${item.productId}
      `;
    }

    return { ...order, status: "cancelled", paymentStatus: "expired" };
  });
}
