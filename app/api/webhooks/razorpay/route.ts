import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { scheduleOrderConfirmationEmail } from "@/lib/order-confirmation-email";
import { recordCapture } from "@/lib/payment-capture";
import { prisma } from "@/lib/prisma";
import { getRazorpayConfig, validRazorpaySignature } from "@/lib/razorpay";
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

export async function POST(request: Request) {
  const config = getRazorpayConfig();
  if (!config) {
    return NextResponse.json({ message: "Payment webhooks are not configured." }, { status: 503 });
  }

  const signature = request.headers.get("x-razorpay-signature");
  const eventId = request.headers.get("x-razorpay-event-id");
  if (!signature || !eventId || eventId.length > 191) {
    return NextResponse.json({ message: "Invalid webhook headers." }, { status: 400 });
  }

  const rawBody = Buffer.from(await request.arrayBuffer());
  if (!validRazorpaySignature(rawBody, config.webhookSecret, signature)) {
    return NextResponse.json({ message: "Invalid webhook signature." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody.toString("utf8"));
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
    if (existingEvent) {
      return {
        duplicate: true,
        matched: false,
        confirmationOrder: null,
      };
    }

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
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "P2002"
      ) {
        return {
          duplicate: true,
          matched: false,
          confirmationOrder: null,
        };
      }
      throw error;
    }

    const capture = await recordCapture(tx, payment);
    if (capture) {
      await tx.paymentWebhookEvent.update({
        where: { providerEventId: eventId },
        data: { orderReference: capture.publicReference },
      });
    }
    return {
      duplicate: false,
      matched: Boolean(capture),
      confirmationOrder: capture?.confirmationOrder ?? null,
    };
  }, { isolationLevel: "ReadCommitted" });

  if (result.confirmationOrder) {
    scheduleOrderConfirmationEmail(result.confirmationOrder.customerEmail, result.confirmationOrder);
  }

  return NextResponse.json({
    received: true,
    duplicate: result.duplicate,
    matched: result.matched,
  });
}
