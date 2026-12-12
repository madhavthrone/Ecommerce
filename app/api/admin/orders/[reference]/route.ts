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

type LockedOrder = {
  id: string;
  status: string;
  paymentStatus: string;
  paymentProvider: string;
};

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
      const updated = await prisma.$queryRaw<
        Array<{ trackingUrl: string | null }>
      >`
        UPDATE "Order"
        SET "trackingUrl" = ${trackingUrl}, "updatedAt" = NOW()
        WHERE "publicReference" = ${reference}
        RETURNING "trackingUrl"
      `;
      if (!updated[0]) {
        return NextResponse.json({ message: "Order not found." }, { status: 404 });
      }

      recordAdminAudit({
        adminUserId: admin.userId,
        action: "update_order_tracking",
        resourceType: "order",
        resourceId: reference,
        metadata: { trackingLinkSet: updated[0].trackingUrl !== null },
      });

      return NextResponse.json({ order: updated[0] });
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
      const rows = await tx.$queryRaw<LockedOrder[]>`
        SELECT "id", "status", "paymentStatus", "paymentProvider"
        FROM "Order"
        WHERE "publicReference" = ${reference}
        LIMIT 1
        FOR UPDATE
      `;
      const order = rows[0];
      if (!order) throw new InvalidTransitionError("Order not found.");

      if (
        order.status === "pending_payment" &&
        order.paymentStatus === "pending" &&
        status === "cancelled"
      ) {
        await tx.$executeRaw`
          UPDATE "Order"
          SET "status" = 'cancelled', "paymentStatus" = 'cancelled', "updatedAt" = NOW()
          WHERE "id" = ${order.id}
        `;
        const orderItems = await tx.$queryRaw<
          Array<{ productId: string; quantity: number }>
        >`
          SELECT "productId", "quantity"
          FROM "OrderItem"
          WHERE "orderId" = ${order.id} AND "productId" IS NOT NULL
          ORDER BY "productId" ASC
        `;
        for (const item of orderItems) {
          await tx.$executeRaw`
            UPDATE "Product" SET "stock" = "stock" + ${item.quantity}
            WHERE "id" = ${item.productId}
          `;
        }
      } else if (
        order.paymentProvider === "cash_on_delivery" &&
        order.status === "fulfilled" &&
        order.paymentStatus === "cod_due" &&
        status === "cash_collected"
      ) {
        await tx.$executeRaw`
          UPDATE "Order" SET "paymentStatus" = 'paid', "updatedAt" = NOW()
          WHERE "id" = ${order.id}
            AND "status" = 'fulfilled'
            AND "paymentStatus" = 'cod_due'
            AND "paymentProvider" = 'cash_on_delivery'
        `;
      } else if (
        ["paid", "confirmed"].includes(order.status) &&
        status === "processing"
      ) {
        await tx.$executeRaw`
          UPDATE "Order" SET "status" = 'processing', "updatedAt" = NOW()
          WHERE "id" = ${order.id} AND "status" IN ('paid', 'confirmed')
        `;
      } else if (
        order.status === "processing" &&
        status === "fulfilled"
      ) {
        await tx.$executeRaw`
          UPDATE "Order"
          SET "status" = 'fulfilled', "fulfilledAt" = NOW(), "updatedAt" = NOW()
          WHERE "id" = ${order.id} AND "status" = 'processing'
        `;
      } else {
        throw new InvalidTransitionError(
          "This order cannot be moved to that status.",
        );
      }

      return tx.$queryRaw<Array<{ status: string; paymentStatus: string }>>`
        SELECT "status", "paymentStatus" FROM "Order" WHERE "id" = ${order.id}
      `;
    });

    recordAdminAudit({
      adminUserId: admin.userId,
      action: "update_order_status",
      resourceType: "order",
      resourceId: reference,
      metadata: {
        status: updated[0]?.status ?? status,
        paymentStatus: updated[0]?.paymentStatus ?? null,
      },
    });

    return NextResponse.json({ order: updated[0] });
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
