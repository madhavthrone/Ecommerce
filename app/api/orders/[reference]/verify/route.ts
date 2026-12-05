import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { requireSameOrigin } from "@/lib/admin-api";
import { requireCustomer } from "@/lib/order-session";
import { orderReferenceSchema } from "@/lib/order-validation";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { getRazorpayCheckoutConfig } from "@/lib/razorpay";
import { z } from "zod";

const verificationSchema = z.object({
  razorpay_order_id: z.string().min(1).max(100),
  razorpay_payment_id: z.string().min(1).max(100),
  razorpay_signature: z.string().regex(/^[a-f0-9]{64}$/i),
});

const paymentSchema = z.object({
  id: z.string(),
  order_id: z.string(),
  amount: z.number().int(),
  currency: z.literal("INR"),
  status: z.string(),
});

type OrderRow = {
  id: string;
  status: string;
  paymentStatus: string;
  totalPaise: number;
  inventoryExpiresAt: Date;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
};

function signaturesMatch(expected: string, received: string) {
  const expectedBuffer = Buffer.from(expected, "hex");
  const receivedBuffer = Buffer.from(received, "hex");
  return (
    expectedBuffer.length === receivedBuffer.length &&
    timingSafeEqual(expectedBuffer, receivedBuffer)
  );
}

export async function POST(
  request: Request,
  context: { params: Promise<{ reference: string }> },
) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  const customer = await requireCustomer(request.headers);
  if (customer instanceof Response) return customer;
  const rate = consumeRateLimit(`razorpay-verify:${customer.userId}`, 10, 60_000);
  if (!rate.allowed) {
    return rateLimitResponse(
      rate.retryAfterSeconds,
      "Too many verification attempts. Please wait a moment.",
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid payment response." }, { status: 400 });
  }
  const parsed = verificationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid payment response." }, { status: 400 });
  }

  const config = getRazorpayCheckoutConfig();
  if (!config) {
    return NextResponse.json({ message: "Razorpay is not configured." }, { status: 503 });
  }
  const { reference } = await context.params;
  if (!orderReferenceSchema.safeParse(reference).success) {
    return NextResponse.json({ message: "Order not found." }, { status: 404 });
  }

  const rows = await prisma.$queryRaw<OrderRow[]>`
    SELECT "id", "status", "paymentStatus", "totalPaise", "inventoryExpiresAt",
      "razorpayOrderId", "razorpayPaymentId"
    FROM "Order"
    WHERE "publicReference" = ${reference} AND "userId" = ${customer.userId}
    LIMIT 1
  `;
  const order = rows[0];
  if (!order) {
    return NextResponse.json({ message: "Order not found." }, { status: 404 });
  }
  if (order.razorpayOrderId !== parsed.data.razorpay_order_id) {
    return NextResponse.json({ message: "Payment does not match this order." }, { status: 409 });
  }

  const expectedSignature = createHmac("sha256", config.keySecret)
    .update(`${parsed.data.razorpay_order_id}|${parsed.data.razorpay_payment_id}`)
    .digest("hex");
  if (!signaturesMatch(expectedSignature, parsed.data.razorpay_signature)) {
    return NextResponse.json({ message: "Payment signature is invalid." }, { status: 400 });
  }

  if (
    order.paymentStatus === "paid" &&
    order.razorpayPaymentId === parsed.data.razorpay_payment_id
  ) {
    return NextResponse.json(
      { paymentStatus: "paid", status: order.status },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  let providerResponse: Response;
  try {
    providerResponse = await fetch(
      `https://api.razorpay.com/v1/payments/${encodeURIComponent(parsed.data.razorpay_payment_id)}`,
      {
        headers: {
          Authorization: `Basic ${Buffer.from(
            `${config.keyId}:${config.keySecret}`,
          ).toString("base64")}`,
        },
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      },
    );
  } catch (error) {
    const timedOut =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError");
    return NextResponse.json(
      {
        message: timedOut
          ? "Razorpay verification timed out. Check your order status shortly."
          : "Payment could not be verified with Razorpay right now.",
      },
      { status: timedOut ? 504 : 502 },
    );
  }

  if (!providerResponse.ok) {
    return NextResponse.json(
      { message: "Payment could not be verified with Razorpay." },
      { status: 502 },
    );
  }

  let providerBody: unknown;
  try {
    providerBody = await providerResponse.json();
  } catch {
    return NextResponse.json({ message: "Invalid Razorpay response." }, { status: 502 });
  }
  const payment = paymentSchema.safeParse(providerBody);
  if (
    !payment.success ||
    payment.data.id !== parsed.data.razorpay_payment_id ||
    payment.data.order_id !== order.razorpayOrderId ||
    payment.data.amount !== order.totalPaise
  ) {
    return NextResponse.json({ message: "Payment details do not match this order." }, { status: 409 });
  }
  if (payment.data.status !== "captured") {
    return NextResponse.json(
      { paymentStatus: payment.data.status, message: "Payment is not captured yet." },
      { status: 202, headers: { "Cache-Control": "no-store" } },
    );
  }

  const updated = await prisma.$queryRaw<Array<{ status: string; paymentStatus: string }>>`
    UPDATE "Order"
    SET "paymentStatus" = 'paid',
      "status" = CASE
        WHEN "status" IN ('cancelled', 'expired', 'payment_review')
          OR "inventoryExpiresAt" <= NOW() THEN 'payment_review'
        ELSE 'paid'
      END,
      "razorpayPaymentId" = ${payment.data.id},
      "updatedAt" = NOW()
    WHERE "id" = ${order.id}
      AND "paymentStatus" IN ('pending', 'cancelled', 'expired')
      AND "razorpayOrderId" = ${payment.data.order_id}
    RETURNING "status", "paymentStatus"
  `;
  if (!updated[0]) {
    return NextResponse.json(
      { message: "Order payment state changed. Refresh the order status." },
      { status: 409 },
    );
  }

  return NextResponse.json(updated[0], {
    headers: { "Cache-Control": "no-store" },
  });
}
