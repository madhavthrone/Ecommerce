import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { requireSameOrigin } from "@/lib/admin-api";
import { requireCustomer } from "@/lib/order-session";
import { orderReferenceSchema } from "@/lib/order-validation";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import {
  isDamageReturnReason,
  isWithinDamageReturnWindow,
} from "@/lib/return-policy";
import { z } from "zod";

const requestSchema = z.object({
  kind: z.enum(["cancellation", "return"]),
  reason: z.string().trim().min(2).max(120),
  message: z.string().trim().max(1000).default(""),
});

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

  if (
    parsed.data.kind === "return" &&
    !isDamageReturnReason(parsed.data.reason)
  ) {
    return NextResponse.json(
      { message: "Returns are only accepted for damaged or defective items." },
      { status: 400 },
    );
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({
        where: { publicReference: reference, userId: customer.userId },
      });
      if (!order) throw new OrderRequestError("Order not found.");

      const pending = await tx.orderServiceRequest.findFirst({
        where: {
          orderId: order.id,
          kind: parsed.data.kind,
          status: { in: ["pending", "approved"] },
        },
        select: { id: true },
      });
      if (pending) {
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
        if (!isWithinDamageReturnWindow(order.fulfilledAt)) {
          throw new OrderRequestError(
            "The 72-hour damage/defect return request window has ended.",
          );
        }
      }

      const id = randomUUID();
      const status = isUnpaidOnlineOrder ? "approved" : "pending";
      const now = new Date();
      await tx.orderServiceRequest.create({
        data: {
          id,
          orderId: order.id,
          userId: customer.userId,
          kind: parsed.data.kind,
          status,
          reason: parsed.data.reason,
          message: parsed.data.message,
          createdAt: now,
          updatedAt: now,
        },
      });

      if (isUnpaidOnlineOrder) {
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
          throw new OrderRequestError(
            "This order is no longer available for cancellation.",
          );
        }
        const items = await tx.orderItem.findMany({
          where: { orderId: order.id, productId: { not: null } },
          select: { productId: true, quantity: true },
          orderBy: { productId: "asc" },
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
