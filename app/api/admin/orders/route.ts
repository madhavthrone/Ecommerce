import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-api";
import { prisma } from "@/lib/prisma";

type AdminOrderItemRow = {
  orderId: string;
  productName: string;
  productSku: string;
  imageUrl: string;
  quantity: number;
  unitPricePaise: number;
  lineDiscountPaise: number;
  taxRatePercent: number;
  taxableValuePaise: number;
  gstPaise: number;
  hsnCode: string;
};

export async function GET(request: Request) {
  const admin = await requireAdmin(request.headers);
  if (admin instanceof Response) return admin;
  const url = new URL(request.url);
  const trash = url.searchParams.get("trash") === "true";
  const purgeBefore = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  await prisma.order.deleteMany({
    where: {
      isDeleted: true,
      deletedAt: { lt: purgeBefore },
    },
  });

  const orders = await prisma.order.findMany({
    where: {
      isDeleted: trash,
      ...(trash ? {} : { status: { not: "pending_payment" } }),
    },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      items: {
        orderBy: { createdAt: "asc" },
        select: {
          orderId: true,
          productName: true,
          productSku: true,
          imageUrl: true,
          quantity: true,
          unitPricePaise: true,
          lineDiscountPaise: true,
          taxRatePercent: true,
          taxableValuePaise: true,
          gstPaise: true,
          hsnCode: true,
        },
      },
    },
  });
  const itemsByOrder = new Map<string, AdminOrderItemRow[]>();
  for (const order of orders) {
    itemsByOrder.set(order.id, order.items);
  }

  return NextResponse.json({
    orders: orders.map(({ id, ...order }) => ({
      ...order,
      items: itemsByOrder.get(id) ?? [],
    })),
  });
}
