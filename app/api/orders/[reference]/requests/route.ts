import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { requireSameOrigin } from "@/lib/admin-api";
import { requireCustomer } from "@/lib/order-session";
import { orderReferenceSchema } from "@/lib/order-validation";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { getStoreSettings } from "@/lib/store-settings";
import { z } from "zod";

const requestSchema = z.object({
  kind: z.enum(["cancellation", "return"]),
  reason: z.string().trim().min(2).max(120),
  message: z.string().trim().max(1000).default(""),
});

type LockedOrder = {
  id: string;
  status: string;
  paymentStatus: string;
  paymentProvider: string;
  fulfilledAt: Date | null;
};

class OrderRequestError extends Error {}

export async function POST(
  request: Request,
  context: { params: Promise<{ reference: string }> },
) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  const customer = await requireCustomer(request.headers);
  if (customer instanceof Response) return customer;
  const rate = consumeRateLimit(`order-request:${customer.userId}`, 8, 60_000);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds);

  const { reference } = await context.params;
  if (!orderReferenceSchema.safeParse(reference).success) {
    return NextResponse.json({ message: "Order not found." }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid order request." }, { status: 400 });
  }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: "Choose a reason and check the optional message." },
      { status: 400 },
    );
  }

  const settings = await getStoreSettings();
  try {
    const result = await prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<LockedOrder[]>`
        SELECT o."id", o."status", o."paymentStatus", o."paymentProvider", o."fulfilledAt"
        FROM "Order" o
        WHERE o."publicReference" = ${reference}
          AND o."userId" = ${customer.userId}
        LIMIT 1
        FOR UPDATE
      `;
      const order = rows[0];
      if (!order) throw new OrderRequestError("Order not found.");

      const pending = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id"
        FROM "OrderServiceRequest"
        WHERE "orderId" = ${order.id}
          AND "kind" = ${parsed.data.kind}
          AND "status" IN ('pending', 'approved')
        LIMIT 1
      `;
      if (pending.length) {
        throw new OrderRequestError("A request of this type is already awaiting review.");
      }

      const isUnpaidOnlineOrder =
        parsed.data.kind === "cancellation" &&
        order.status === "pending_payment" &&
        order.paymentStatus === "pending" &&
        order.paymentProvider === "razorpay";
      const canRequestCancellation =
        parsed.data.kind === "cancellation" &&
        (isUnpaidOnlineOrder ||
          ((order.status === "paid" ||
            order.status === "confirmed") &&
            (order.paymentStatus === "paid" ||
              order.paymentStatus === "cod_due")));
      if (parsed.data.kind === "cancellation" && !canRequestCancellation) {
        throw new OrderRequestError(
          "Cancellation is only available before fulfilment starts.",
        );
      }

      if (parsed.data.kind === "return") {
        if (order.status !== "fulfilled") {
          throw new OrderRequestError(
            "Return requests are available after an order is marked fulfilled.",
          );
        }
        if (!order.fulfilledAt) {
          throw new OrderRequestError(
            "The fulfilment date is not available for this order.",
          );
        }
        const returnDeadline =
          order.fulfilledAt.getTime() +
          settings.returnWindowDays * 24 * 60 * 60 * 1000;
        if (Date.now() > returnDeadline) {
          throw new OrderRequestError(
            `The ${settings.returnWindowDays}-day return request window has ended.`,
          );
        }
      }

      const id = randomUUID();
      const status = isUnpaidOnlineOrder ? "approved" : "pending";
      await tx.$executeRaw`
        INSERT INTO "OrderServiceRequest" (
          "id", "orderId", "userId", "kind", "status", "reason", "message",
          "createdAt", "updatedAt"
        ) VALUES (
          ${id}, ${order.id}, ${customer.userId}, ${parsed.data.kind}, ${status},
          ${parsed.data.reason}, ${parsed.data.message}, NOW(), NOW()
        )
      `;

      if (isUnpaidOnlineOrder) {
        await tx.$executeRaw`
          UPDATE "Order"
          SET "status" = 'cancelled', "paymentStatus" = 'cancelled', "updatedAt" = NOW()
          WHERE "id" = ${order.id}
            AND "status" = 'pending_payment'
            AND "paymentStatus" = 'pending'
        `;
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
      }

      return { status, orderStatus: isUnpaidOnlineOrder ? "cancelled" : order.status };
    });

    return NextResponse.json({ request: result }, { status: 201 });
  } catch (error) {
    if (error instanceof OrderRequestError) {
      const status = error.message === "Order not found." ? 404 : 409;
      return NextResponse.json({ message: error.message }, { status });
    }
    console.error("Customer order request error:", error);
    return NextResponse.json(
      { message: "Could not submit this order request." },
      { status: 500 },
    );
  }
}
