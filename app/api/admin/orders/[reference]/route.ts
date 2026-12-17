import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin, requireSameOrigin } from "@/lib/admin-api";
import { recordAdminAudit } from "@/lib/audit-log";
import {
  orderReferenceSchema,
  trackingUrlSchema,
} from "@/lib/order-validation";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";

const transitionSchema = z.object({
  status: z.enum(["cancelled", "processing", "fulfilled", "cash_collected"]),
});
const trackingUpdateSchema = z.object({ trackingUrl: trackingUrlSchema });
const orderUpdateSchema = z.union([
  transitionSchema.strict(),
  trackingUpdateSchema.strict(),
]);

class InvalidTransitionError extends Error {}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ reference: string }> },
) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  const admin = await requireAdmin(request.headers);
  if (admin instanceof Response) return admin;

  const rate = consumeRateLimit(`admin-order-update:${admin.userId}`, 60, 60_000);
  if (!rate.allowed) {
    return rateLimitResponse(rate.retryAfterSeconds);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid order update." }, { status: 400 });
  }
  const parsed = orderUpdateSchema.safeParse(body);
  if (!parsed.success) {
    const hasTrackingUrl =
      typeof body === "object" && body !== null && "trackingUrl" in body;
    return NextResponse.json(
      {
        message: hasTrackingUrl
          ? "Enter a valid HTTPS tracking URL."
          : "Choose a valid order action.",
      },
      { status: 400 },
    );
  }
  const { reference } = await context.params;
  if (!orderReferenceSchema.safeParse(reference).success) {
    return NextResponse.json({ message: "Order not found." }, { status: 404 });
  }

  if ("trackingUrl" in parsed.data) {
    const trackingUrl = parsed.data.trackingUrl || null;
    try {
      const existing = await prisma.order.findUnique({
        where: { publicReference: reference },
        select: { id: true, trackingUrl: true },
      });
      if (!existing) {
        return NextResponse.json({ message: "Order not found." }, { status: 404 });
      }
      const updated = await prisma.order.update({
        where: { id: existing.id },
        data: { trackingUrl, updatedAt: new Date() },
        select: { trackingUrl: true },
      });

      recordAdminAudit({
        adminUserId: admin.userId,
        action: "update_order_tracking",
        resourceType: "order",
        resourceId: reference,
        metadata: { trackingLinkSet: updated.trackingUrl !== null },
      });

      return NextResponse.json({ order: updated });
    } catch (error) {
      console.error("Admin order tracking update error:", error);
      return NextResponse.json(
        { message: "Could not update the tracking link right now." },
        { status: 500 },
      );
    }
  }

  const status = parsed.data.status;
  try {
    const updated = await prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { publicReference: reference },
      });
      if (!order) throw new InvalidTransitionError("Order not found.");
      if (order.codAdvancePaise > 0 && status !== "cancelled" &&
          (!order.razorpayPaymentId || order.paymentStatus !== "cod_due")) {
        throw new InvalidTransitionError("A verified advance is required before fulfilment.");
      }
      const now = new Date();

      if (
        order.status === "pending_payment" &&
        order.paymentStatus === "pending" &&
        status === "cancelled"
      ) {
        const cancelled = await tx.order.updateMany({
          where: {
            id: order.id,
            status: "pending_payment",
            paymentStatus: "pending",
          },
          data: {
            status: "cancelled",
            paymentStatus: "cancelled",
            updatedAt: now,
          },
        });
        if (cancelled.count !== 1) {
          throw new InvalidTransitionError(
            "This order has already changed status.",
          );
        }
        const orderItems = await tx.orderItem.findMany({
          where: { orderId: order.id, productId: { not: null } },
          select: { productId: true, quantity: true },
        });
        for (const item of orderItems) {
          if (!item.productId) continue;
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { increment: item.quantity }, updatedAt: now },
          });
        }
      } else if (
        order.paymentProvider === "cash_on_delivery" &&
        order.status === "fulfilled" &&
        order.paymentStatus === "cod_due" &&
        status === "cash_collected"
      ) {
        await tx.order.updateMany({
          where: {
            id: order.id,
            status: "fulfilled",
            paymentStatus: "cod_due",
            paymentProvider: "cash_on_delivery",
          },
          data: { paymentStatus: "paid", updatedAt: now },
        });
      } else if (
        ["paid", "confirmed"].includes(order.status) &&
        status === "processing"
      ) {
        await tx.order.updateMany({
          where: { id: order.id, status: { in: ["paid", "confirmed"] } },
          data: { status: "processing", updatedAt: now },
        });
      } else if (
        order.status === "processing" &&
        status === "fulfilled"
      ) {
        await tx.order.updateMany({
          where: { id: order.id, status: "processing" },
          data: { status: "fulfilled", fulfilledAt: now, updatedAt: now },
        });
      } else {
        throw new InvalidTransitionError(
          "This order cannot be moved to that status.",
        );
      }

      return tx.order.findUnique({
        where: { id: order.id },
        select: { status: true, paymentStatus: true },
      });
    });

    recordAdminAudit({
      adminUserId: admin.userId,
      action: "update_order_status",
      resourceType: "order",
      resourceId: reference,
      metadata: {
        status: updated?.status ?? status,
        paymentStatus: updated?.paymentStatus ?? null,
      },
    });

    return NextResponse.json({ order: updated });
  } catch (error) {
    if (error instanceof InvalidTransitionError) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    console.error("Admin order update error:", error);
    return NextResponse.json(
      { message: "Could not update order status right now." },
      { status: 500 },
    );
  }
}
