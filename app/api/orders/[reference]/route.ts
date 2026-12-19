import { NextResponse } from "next/server";
import { requireCustomer } from "@/lib/order-session";
import { canStartPayment } from "@/lib/payment-terms";
import { expirePendingPaymentOrder } from "@/lib/order-lifecycle";
import { orderReferenceSchema } from "@/lib/order-validation";
import { prisma } from "@/lib/prisma";
import { isWithinDamageReturnWindow } from "@/lib/return-policy";

export async function GET(
  request: Request,
  context: { params: Promise<{ reference: string }> },
) {
  const customer = await requireCustomer(request.headers);
  if (customer instanceof Response) return customer;

  const { reference } = await context.params;
  if (!orderReferenceSchema.safeParse(reference).success) {
    return NextResponse.json({ message: "Order not found." }, { status: 404 });
  }

  const lifecycleOrder = await expirePendingPaymentOrder(
    reference,
    customer.userId,
  );
  if (!lifecycleOrder) {
    return NextResponse.json({ message: "Order not found." }, { status: 404 });
  }

  const row = await prisma.order.findFirst({
    where: { userId: customer.userId, publicReference: reference, isDeleted: false },
  });

  if (!row) {
    return NextResponse.json({ message: "Order not found." }, { status: 404 });
  }

  const items = await prisma.orderItem.findMany({
    where: { orderId: row.id },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: {
      productName: true,
      productSku: true,
      productSlug: true,
      imageUrl: true,
      unitPricePaise: true,
      quantity: true,
      lineTotalPaise: true,
      lineDiscountPaise: true,
      taxRatePercent: true,
      taxableValuePaise: true,
      gstPaise: true,
      hsnCode: true,
    },
  });
  const serviceRequests = await prisma.orderServiceRequest.findMany({
    where: { orderId: row.id, userId: customer.userId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      kind: true,
      status: true,
      reason: true,
      message: true,
      createdAt: true,
      updatedAt: true,
    },
  });
  const canRetryPayment = canStartPayment(row);
  const canRequestReturn =
    row.status === "fulfilled" &&
    isWithinDamageReturnWindow(row.fulfilledAt);
  return NextResponse.json(
    {
      order: {
        publicReference: row.publicReference,
        status: row.status,
        paymentStatus: row.paymentStatus,
        paymentProvider: row.paymentProvider,
        trackingUrl: row.trackingUrl,
        customerName: row.customerName,
        customerEmail: row.customerEmail,
        customerPhone: row.customerPhone,
        subtotalPaise: row.subtotalPaise,
        discountPaise: row.discountPaise,
        couponCode: row.couponCode,
        couponPercent: row.couponPercent,
        shippingPaise: row.shippingPaise,
        totalPaise: row.totalPaise,
        codAdvancePaise: row.codAdvancePaise,
        advancePaid: row.codAdvancePaise > 0 && Boolean(row.razorpayPaymentId),
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        fulfilledAt: row.fulfilledAt,
        inventoryExpiresAt: row.inventoryExpiresAt,
        canRetryPayment,
        canRequestReturn,
        serviceRequests,
        items,
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
