import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { requireSameOrigin } from "@/lib/admin-api";
import { requireCustomer } from "@/lib/order-session";
import { scheduleOrderConfirmationEmail } from "@/lib/order-confirmation-email";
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

  const order = await prisma.order.findFirst({
    where: { publicReference: reference, userId: customer.userId },
  });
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

  const now = new Date();
  const nextStatus =
    ["cancelled", "expired", "payment_review"].includes(order.status) ||
    order.inventoryExpiresAt <= now
      ? "payment_review"
      : "paid";
  const updated = await prisma.order.updateMany({
    where: {
      id: order.id,
      paymentStatus: { in: ["pending", "cancelled", "expired"] },
      razorpayOrderId: payment.data.order_id,
    },
    data: {
      paymentStatus: "paid",
      status: nextStatus,
      razorpayPaymentId: payment.data.id,
      updatedAt: now,
    },
  });
  if (updated.count !== 1) {
    return NextResponse.json(
      { message: "Order payment state changed. Refresh the order status." },
      { status: 409 },
    );
  }
  const current = await prisma.order.findUnique({
    where: { id: order.id },
    select: {
      publicReference: true,
      customerName: true,
      customerEmail: true,
      paymentProvider: true,
      status: true,
      paymentStatus: true,
      subtotalPaise: true,
      shippingPaise: true,
      totalPaise: true,
      addressLine1: true,
      addressLine2: true,
      city: true,
      region: true,
      postalCode: true,
      country: true,
      items: {
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        select: {
          productName: true,
          quantity: true,
          unitPricePaise: true,
          lineTotalPaise: true,
        },
      },
    },
  });
  if (!current) {
    return NextResponse.json(
      { message: "Order payment state changed. Refresh the order status." },
      { status: 409 },
    );
  }

  scheduleOrderConfirmationEmail(current.customerEmail, {
    publicReference: current.publicReference,
    customerName: current.customerName,
    paymentProvider: current.paymentProvider,
    paymentStatus: current.paymentStatus,
    status: current.status,
    subtotalPaise: current.subtotalPaise,
    shippingPaise: current.shippingPaise,
    totalPaise: current.totalPaise,
    addressLine1: current.addressLine1,
    addressLine2: current.addressLine2,
    city: current.city,
    region: current.region,
    postalCode: current.postalCode,
    country: current.country,
    items: current.items,
  });

  return NextResponse.json(
    {
      status: current.status,
      paymentStatus: current.paymentStatus,
      emailNotification: "scheduled",
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
