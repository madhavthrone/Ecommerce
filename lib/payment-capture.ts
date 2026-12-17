import type { Prisma } from "@prisma/client";
import { matchesCapture } from "./payment-terms.ts";

type Capture = Parameters<typeof matchesCapture>[1];

// Both authenticated checkout verification and signed webhooks use this transition.
// ReadCommitted lets a concurrent loser see the winner's payment or cancellation.
export async function recordCapture(tx: Prisma.TransactionClient, payment: Capture) {
  const order = await tx.order.findUnique({ where: { razorpayOrderId: payment.order_id } });
  if (!order || !matchesCapture(order, payment)) return null;

  const now = new Date();
  const guard = {
    id: order.id,
    razorpayOrderId: payment.order_id,
    razorpayPaymentId: null,
    codAdvancePaise: order.codAdvancePaise,
    totalPaise: order.totalPaise,
  };
  const pending = { ...guard, status: "pending_payment", paymentStatus: "pending" };
  const captured = { razorpayPaymentId: payment.id, updatedAt: now };
  const advance = order.codAdvancePaise > 0;
  const applied = await tx.order.updateMany({
    where: { ...pending, inventoryExpiresAt: { gt: now } },
    data: {
      ...captured,
      status: advance ? "confirmed" : "paid",
      paymentStatus: advance ? "cod_due" : "paid",
    },
  });

  if (!applied.count && !order.razorpayPaymentId) {
    // A late capture must never bring an order back into fulfilment.
    const review = {
      ...captured,
      status: "payment_review",
      paymentStatus: advance ? "advance_paid" : "paid",
    };
    const expired = await tx.order.updateMany({
      where: { ...pending, inventoryExpiresAt: { lte: now } },
      data: review,
    });
    if (expired.count) {
      // Expiry cleanup hasn't run yet. Only the winner releases inventory.
      const items = await tx.orderItem.findMany({
        where: { orderId: order.id, productId: { not: null } },
        select: { productId: true, quantity: true },
        orderBy: { productId: "asc" },
      });
      for (const item of items) {
        if (item.productId) await tx.product.update({
          where: { id: item.productId },
          data: { stock: { increment: item.quantity }, updatedAt: now },
        });
      }
    } else {
      await tx.order.updateMany({
        where: {
          ...guard,
          status: { in: ["cancelled", "expired"] },
          paymentStatus: { in: ["cancelled", "expired"] },
        },
        data: review,
      });
    }
  }

  const current = await tx.order.findUniqueOrThrow({
    where: { id: order.id },
    select: {
      publicReference: true, customerName: true, customerEmail: true,
      paymentProvider: true, paymentStatus: true, status: true, razorpayPaymentId: true,
      codAdvancePaise: true, subtotalPaise: true, shippingPaise: true, totalPaise: true,
      discountPaise: true, couponCode: true, couponPercent: true,
      addressLine1: true, addressLine2: true, city: true, region: true, postalCode: true, country: true,
      items: {
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        select: { productName: true, quantity: true, lineTotalPaise: true },
      },
    },
  });
  if (current.razorpayPaymentId !== payment.id) return null;
  return {
    publicReference: current.publicReference,
    status: current.status,
    paymentStatus: current.paymentStatus,
    confirmationOrder: applied.count === 1 ? current : null,
  };
}
