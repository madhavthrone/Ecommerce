import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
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
    const recorded = await tx.$queryRaw<Array<{ id: string }>>`
      INSERT INTO "PaymentWebhookEvent" (
        "id", "providerEventId", "eventType", "processedAt"
      ) VALUES (
        ${randomUUID()}, ${eventId}, ${parsed.data.event}, NOW()
      )
      ON CONFLICT ("providerEventId") DO NOTHING
      RETURNING "id"
    `;
    if (!recorded.length) return { duplicate: true, matched: false };

    const orders = await tx.$queryRaw<Array<{
      id: string;
      totalPaise: number;
      inventoryExpiresAt: Date;
    }>>`
      SELECT "id", "totalPaise", "inventoryExpiresAt"
      FROM "Order"
      WHERE "razorpayOrderId" = ${payment.order_id}
      LIMIT 1
      FOR UPDATE
    `;
    const order = orders[0];
    if (!order) return { duplicate: false, matched: false };
    if (payment.currency !== "INR" || payment.amount !== order.totalPaise) {
      return { duplicate: false, matched: false };
    }

    await tx.$executeRaw`
      UPDATE "PaymentWebhookEvent"
      SET "orderReference" = (
        SELECT "publicReference" FROM "Order" WHERE "id" = ${order.id}
      )
      WHERE "providerEventId" = ${eventId}
    `;
    await tx.$executeRaw`
      UPDATE "Order"
      SET "paymentStatus" = 'paid',
        "status" = CASE
          WHEN "status" IN ('cancelled', 'expired', 'payment_review')
            OR "inventoryExpiresAt" <= NOW() THEN 'payment_review'
          ELSE 'paid'
        END,
        "razorpayPaymentId" = ${payment.id},
        "updatedAt" = NOW()
      WHERE "id" = ${order.id}
        AND "paymentStatus" IN ('pending', 'cancelled', 'expired')
    `;
    return { duplicate: false, matched: true };
  });

  return NextResponse.json({ received: true, ...result });
}
