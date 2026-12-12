import { NextResponse } from "next/server";
import { requireCustomer } from "@/lib/order-session";
import { expirePendingPaymentOrder } from "@/lib/order-lifecycle";
import { orderReferenceSchema } from "@/lib/order-validation";
import { prisma } from "@/lib/prisma";
import { getStoreSettings } from "@/lib/store-settings";

type OrderRow = {
  id: string;
  publicReference: string;
  status: string;
  paymentStatus: string;
  paymentProvider: string;
  trackingUrl: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  subtotalPaise: number;
  shippingPaise: number;
  totalPaise: number;
  createdAt: Date;
  updatedAt: Date;
  fulfilledAt: Date | null;
  inventoryExpiresAt: Date;
};

type ServiceRequestRow = {
  id: string;
  kind: string;
  status: string;
  reason: string;
  message: string;
  createdAt: Date;
  updatedAt: Date;
};

type OrderItemRow = {
  productName: string;
  productSku: string;
  imageUrl: string;
  unitPricePaise: number;
  quantity: number;
  lineTotalPaise: number;
};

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

  const rows = await prisma.$queryRaw<OrderRow[]>`
    SELECT "id", "publicReference", "status", "paymentStatus", "paymentProvider",
      "trackingUrl", "customerName", "customerEmail", "customerPhone", "subtotalPaise",
      "shippingPaise", "totalPaise", "createdAt", "updatedAt", "fulfilledAt",
      "inventoryExpiresAt"
    FROM "Order"
    WHERE "userId" = ${customer.userId} AND "publicReference" = ${reference}
    LIMIT 1
  `;
  const row = rows[0];

  if (!row) {
    return NextResponse.json({ message: "Order not found." }, { status: 404 });
  }

  const items = await prisma.$queryRaw<OrderItemRow[]>`
    SELECT "productName", "productSku", "imageUrl", "unitPricePaise",
      "quantity", "lineTotalPaise"
    FROM "OrderItem"
    WHERE "orderId" = ${row.id}
    ORDER BY "createdAt" ASC, "id" ASC
  `;
  const serviceRequests = await prisma.$queryRaw<ServiceRequestRow[]>`
    SELECT "id", "kind", "status", "reason", "message", "createdAt", "updatedAt"
    FROM "OrderServiceRequest"
    WHERE "orderId" = ${row.id} AND "userId" = ${customer.userId}
    ORDER BY "createdAt" DESC
  `;
  const settings = await getStoreSettings();
  const canRetryPayment =
    row.status === "pending_payment" &&
    row.paymentStatus === "pending" &&
    row.paymentProvider === "razorpay" &&
    row.inventoryExpiresAt.getTime() > Date.now();
  const canRequestReturn =
    row.status === "fulfilled" &&
    row.fulfilledAt !== null &&
    Date.now() <=
      row.fulfilledAt.getTime() +
        settings.returnWindowDays * 24 * 60 * 60 * 1000;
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
        shippingPaise: row.shippingPaise,
        totalPaise: row.totalPaise,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        fulfilledAt: row.fulfilledAt,
        inventoryExpiresAt: row.inventoryExpiresAt,
        returnWindowDays: settings.returnWindowDays,
        canRetryPayment,
        canRequestReturn,
        serviceRequests,
        items,
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
