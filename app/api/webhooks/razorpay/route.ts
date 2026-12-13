import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getRazorpayConfig } from "@/lib/razorpay";
import { z } from "zod";

const webhookSchema = z.object({
  event: z.string(),
  payload: z.object({
    payment: z.object({
      entity: z.object({
        id: z.string(),
        order_id: z.string(),
        amount: z.number().int(),
        currency: z.string(),
        status: z.string(),
      }),
    }).optional(),
  }),
});

function signaturesMatch(expected: string, received: string) {
  const expectedBuffer = Buffer.from(expected, "hex");
  const receivedBuffer = Buffer.from(received, "hex");
  return (
    expectedBuffer.length === receivedBuffer.length &&
    timingSafeEqual(expectedBuffer, receivedBuffer)
  );
}

export async function POST(request: Request) {
  const config = getRazorpayConfig();
  if (!config) {
    return NextResponse.json({ message: "Payment webhooks are not configured." }, { status: 503 });
  }

  const signature = request.headers.get("x-razorpay-signature");
  const eventId = request.headers.get("x-razorpay-event-id");
  if (!signature || !eventId || eventId.length > 200) {
    return NextResponse.json({ message: "Invalid webhook headers." }, { status: 400 });
  }

  const rawBody = await request.text();
  const expectedSignature = createHmac("sha256", config.webhookSecret)
    .update(rawBody)
    .digest("hex");
  if (!signaturesMatch(expectedSignature, signature)) {
    return NextResponse.json({ message: "Invalid webhook signature." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ message: "Invalid webhook body." }, { status: 400 });
  }
  const parsed = webhookSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Unsupported webhook payload." }, { status: 400 });
  }

  const payment = parsed.data.payload.payment?.entity;
  if (
    !payment ||
    !["payment.captured", "order.paid"].includes(parsed.data.event) ||
    payment.status !== "captured"
  ) {
    return NextResponse.json({ received: true, ignored: true });
  }

  const result = await prisma.$transaction(async (tx) => {
    const existingEvent = await tx.paymentWebhookEvent.findUnique({
      where: { providerEventId: eventId },
    });
    if (existingEvent) return { duplicate: true, matched: false };

    try {
      await tx.paymentWebhookEvent.create({
        data: {
          id: randomUUID(),
          providerEventId: eventId,
          eventType: parsed.data.event,
          processedAt: new Date(),
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        return { duplicate: true, matched: false };
      }
      throw error;
    }

    const order = await tx.order.findFirst({
      where: { razorpayOrderId: payment.order_id },
    });
    if (!order) return { duplicate: false, matched: false };
    if (payment.currency !== "INR" || payment.amount !== order.totalPaise) {
      return { duplicate: false, matched: false };
    }

    await tx.paymentWebhookEvent.update({
      where: { providerEventId: eventId },
      data: { orderReference: order.publicReference },
    });
    const now = new Date();
    const nextStatus =
      ["cancelled", "expired", "payment_review"].includes(order.status) ||
      order.inventoryExpiresAt <= now
        ? "payment_review"
        : "paid";
    await tx.order.updateMany({
      where: {
        id: order.id,
        paymentStatus: { in: ["pending", "cancelled", "expired"] },
      },
      data: {
        paymentStatus: "paid",
        status: nextStatus,
        razorpayPaymentId: payment.id,
        updatedAt: now,
      },
    });
    return { duplicate: false, matched: true };
  });

  return NextResponse.json({ received: true, ...result });
}
