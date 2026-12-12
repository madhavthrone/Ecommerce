import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { requireAdmin } from "@/lib/admin-api";
import { prisma } from "@/lib/prisma";

type AdminOrderRow = {
  id: string;
  publicReference: string;
  status: string;
  paymentStatus: string;
  paymentProvider: string;
  trackingUrl: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  region: string;
  postalCode: string;
  country: string;
  subtotalPaise: number;
  shippingPaise: number;
  totalPaise: number;
  createdAt: Date;
};

type AdminOrderItemRow = {
  orderId: string;
  productName: string;
  productSku: string;
  imageUrl: string;
  quantity: number;
  unitPricePaise: number;
};

export async function GET(request: Request) {
  const admin = await requireAdmin(request.headers);
  if (admin instanceof Response) return admin;

  const orders = await prisma.$queryRaw<AdminOrderRow[]>`
    SELECT "id", "publicReference", "status", "paymentStatus", "paymentProvider",
      "trackingUrl",
      "customerName", "customerEmail", "customerPhone",
      "addressLine1", "addressLine2", "city", "region", "postalCode", "country",
      "subtotalPaise", "shippingPaise", "totalPaise", "createdAt"
    FROM "Order"
    WHERE "status" <> 'pending_payment'
    ORDER BY "createdAt" DESC
    LIMIT 100
  `;
  const items = orders.length
    ? await prisma.$queryRaw<AdminOrderItemRow[]>`
        SELECT "orderId", "productName", "productSku", "imageUrl",
          "quantity", "unitPricePaise"
        FROM "OrderItem"
        WHERE "orderId" IN (${Prisma.join(orders.map((order) => order.id))})
        ORDER BY "createdAt" ASC
      `
    : [];
  const itemsByOrder = new Map<string, AdminOrderItemRow[]>();
  for (const item of items) {
    const bucket = itemsByOrder.get(item.orderId) ?? [];
    bucket.push(item);
    itemsByOrder.set(item.orderId, bucket);
  }

  return NextResponse.json({
    orders: orders.map(({ id, ...order }) => ({
      ...order,
      items: itemsByOrder.get(id) ?? [],
    })),
  });
}
