import { prisma } from "@/lib/prisma";

export async function expirePendingPaymentOrder(
  reference: string,
  userId: string,
) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: { publicReference: reference, userId },
    });
    if (!order) return null;

    if (
      order.status !== "pending_payment" ||
      order.paymentProvider !== "razorpay" ||
      order.inventoryExpiresAt.getTime() > Date.now()
    ) {
      return order;
    }

    const now = new Date();
    const cancelled = await tx.order.updateMany({
      where: {
        id: order.id,
        status: "pending_payment",
        paymentProvider: "razorpay",
        inventoryExpiresAt: { lte: now },
      },
      data: {
        status: "cancelled",
        paymentStatus: "expired",
        updatedAt: now,
      },
    });
    if (cancelled.count !== 1) return order;

    const items = await tx.orderItem.findMany({
      where: { orderId: order.id, productId: { not: null } },
      select: { productId: true, quantity: true },
    });
    for (const item of items) {
      if (!item.productId) continue;
      await tx.product.update({
        where: { id: item.productId },
        data: {
          stock: { increment: item.quantity },
          updatedAt: now,
        },
      });
    }

    return { ...order, status: "cancelled", paymentStatus: "expired" };
  });
}
