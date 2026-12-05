import { NextResponse } from "next/server";
import { requireSameOrigin } from "@/lib/admin-api";
import { requireCustomer } from "@/lib/order-session";
import { orderReferenceSchema } from "@/lib/order-validation";
import { expirePendingPaymentOrder } from "@/lib/order-lifecycle";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import {
  getRazorpayErrorCode,
  getRazorpayOrderFailureMessage,
  getRazorpayCheckoutConfig,
  RAZORPAY_MIN_AMOUNT_PAISE,
} from "@/lib/razorpay";
import { z } from "zod";

const providerOrderSchema = z.object({
  id: z.string().min(1),
  amount: z.number().int().positive(),
  currency: z.literal("INR"),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ reference: string }> },
) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  const customer = await requireCustomer(request.headers);
  if (customer instanceof Response) return customer;
  const rate = consumeRateLimit(`razorpay-order:${customer.userId}`, 5, 60_000);
  if (!rate.allowed) {
    return rateLimitResponse(
      rate.retryAfterSeconds,
      "Too many payment attempts. Please wait a moment.",
    );
  }

  const { reference } = await context.params;
  if (!orderReferenceSchema.safeParse(reference).success) {
    return NextResponse.json({ message: "Order not found." }, { status: 404 });
  }

  const order = await expirePendingPaymentOrder(reference, customer.userId);
  if (!order) {
    return NextResponse.json({ message: "Order not found." }, { status: 404 });
  }
  if (
    order.paymentProvider !== "razorpay" ||
    order.status !== "pending_payment" ||
    order.paymentStatus !== "pending" ||
    order.inventoryExpiresAt.getTime() <= Date.now()
  ) {
    return NextResponse.json(
      { message: "This order is no longer available for payment." },
      { status: 409 },
    );
  }
  if (order.totalPaise < RAZORPAY_MIN_AMOUNT_PAISE) {
    return NextResponse.json(
      { message: "Razorpay requires a minimum order total of ₹1.00." },
      { status: 400 },
    );
  }

  const config = getRazorpayCheckoutConfig();
  if (!config) {
    return NextResponse.json(
      { message: "Razorpay is not configured. No payment has been taken." },
      { status: 503 },
    );
  }

  if (order.razorpayOrderId) {
    return NextResponse.json(
      {
        keyId: config.keyId,
        providerOrderId: order.razorpayOrderId,
        amountPaise: order.totalPaise,
        currency: "INR",
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  let providerResponse: Response;
  try {
    providerResponse = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(
          `${config.keyId}:${config.keySecret}`,
        ).toString("base64")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: order.totalPaise,
        currency: "INR",
        receipt: order.publicReference,
        notes: { orderReference: order.publicReference },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    const timedOut =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError");
    return NextResponse.json(
      {
        message: timedOut
          ? "Razorpay timed out while preparing payment. Your order remains unpaid."
          : "Could not reach Razorpay. Your order remains unpaid.",
      },
      { status: timedOut ? 504 : 502 },
    );
  }

  if (!providerResponse.ok) {
    let providerFailure: unknown = null;
    try {
      providerFailure = await providerResponse.json();
    } catch {
      // Some upstream failures do not include a JSON error body.
    }
    const providerErrorCode = getRazorpayErrorCode(providerFailure);
    console.error("Razorpay order creation failed.", {
      status: providerResponse.status,
      code: providerErrorCode ?? "unknown",
    });
    return NextResponse.json(
      { message: getRazorpayOrderFailureMessage(providerErrorCode) },
      { status: 502 },
    );
  }

  let providerBody: unknown;
  try {
    providerBody = await providerResponse.json();
  } catch {
    return NextResponse.json(
      { message: "Razorpay returned an unreadable payment response." },
      { status: 502 },
    );
  }
  const providerOrder = providerOrderSchema.safeParse(providerBody);
  if (
    !providerOrder.success ||
    providerOrder.data.amount !== order.totalPaise
  ) {
    return NextResponse.json(
      { message: "Razorpay returned an invalid payment order." },
      { status: 502 },
    );
  }

  const saved = await prisma.$queryRaw<Array<{ razorpayOrderId: string }>>`
    UPDATE "Order"
    SET "razorpayOrderId" = ${providerOrder.data.id}, "updatedAt" = NOW()
    WHERE "id" = ${order.id}
      AND "razorpayOrderId" IS NULL
      AND "status" = 'pending_payment'
      AND "inventoryExpiresAt" > NOW()
    RETURNING "razorpayOrderId"
  `;
  const providerOrderId =
    saved[0]?.razorpayOrderId ??
    (
      await prisma.$queryRaw<Array<{ razorpayOrderId: string | null }>>`
        SELECT "razorpayOrderId" FROM "Order" WHERE "id" = ${order.id} LIMIT 1
      `
    )[0]?.razorpayOrderId;
  if (!providerOrderId) {
    return NextResponse.json(
      { message: "This order expired before payment could start." },
      { status: 409 },
    );
  }

  return NextResponse.json(
    {
      keyId: config.keyId,
      providerOrderId,
      amountPaise: order.totalPaise,
      currency: "INR",
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
