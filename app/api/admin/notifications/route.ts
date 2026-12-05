import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-api";
import { prisma } from "@/lib/prisma";

const attentionOrderWhere = {
  status: { in: ["paid", "confirmed", "processing", "payment_review"] },
};

type ReviewNotificationRow = {
  id: string;
  rating: number;
  productName: string;
  reviewerName: string;
  createdAt: Date;
};

type RequestNotificationRow = {
  id: string;
  kind: string;
  reason: string;
  customerName: string;
  publicReference: string;
  createdAt: Date;
};

export async function GET(request: Request) {
  const admin = await requireAdmin(request.headers);
  if (admin instanceof Response) return admin;

  try {
    const [orders, orderCount, reviews, reviewCount, requests, requestCount] =
      await prisma.$transaction([
      prisma.order.findMany({
        where: attentionOrderWhere,
        orderBy: { createdAt: "desc" },
        take: 100,
        select: {
          id: true,
          publicReference: true,
          status: true,
          paymentStatus: true,
          paymentProvider: true,
          createdAt: true,
        },
      }),
      prisma.order.count({ where: attentionOrderWhere }),
      prisma.$queryRaw<ReviewNotificationRow[]>`
        SELECT r."id", r."rating", r."createdAt",
          p."name" AS "productName", u."name" AS "reviewerName"
        FROM "ProductReview" r
        JOIN "Product" p ON p."id" = r."productId"
        JOIN "user" u ON u."id" = r."userId"
        WHERE r."status" = 'pending'
        ORDER BY r."createdAt" DESC
        LIMIT 100
      `,
      prisma.$queryRaw<Array<{ count: number }>>`
        SELECT COUNT(*)::int AS "count"
        FROM "ProductReview"
        WHERE "status" = 'pending'
      `,
      prisma.$queryRaw<RequestNotificationRow[]>`
        SELECT r."id", r."kind", r."reason", r."createdAt",
          o."customerName", o."publicReference"
        FROM "OrderServiceRequest" r
        JOIN "Order" o ON o."id" = r."orderId"
        WHERE r."status" = 'pending'
        ORDER BY r."createdAt" DESC
        LIMIT 100
      `,
      prisma.$queryRaw<Array<{ count: number }>>`
        SELECT COUNT(*)::int AS "count"
        FROM "OrderServiceRequest"
        WHERE "status" = 'pending'
      `,
    ]);

    const notifications = [
      ...orders.map((order) => ({
        id: `order-${order.id}`,
        kind: "order" as const,
        title:
          order.status === "payment_review"
            ? "Payment needs review"
            : "Order needs fulfilment",
        detail: `Order ${order.publicReference} · ${order.paymentProvider === "cash_on_delivery" ? "cash on delivery" : order.paymentStatus.replaceAll("_", " ")}`,
        href: "/admin/orders",
        createdAt: order.createdAt.toISOString(),
      })),
      ...reviews.map((review) => ({
        id: `review-${review.id}`,
        kind: "review" as const,
        title: "Review awaiting approval",
        detail: `${review.productName} · ${review.reviewerName} · ${review.rating}/5`,
        href: "/admin/reviews",
        createdAt: review.createdAt.toISOString(),
      })),
      ...requests.map((item) => ({
        id: `request-${item.id}`,
        kind: "request" as const,
        title:
          item.kind === "return"
            ? "Return request needs review"
            : "Cancellation request needs review",
        detail: `${item.customerName} · Order ${item.publicReference} · ${item.reason}`,
        href: "/admin/order-requests",
        createdAt: item.createdAt.toISOString(),
      })),
    ]
      .sort(
        (left, right) =>
          new Date(right.createdAt).getTime() -
          new Date(left.createdAt).getTime(),
      )
      .slice(0, 100);

    return NextResponse.json(
      {
        orderCount,
        reviewCount: reviewCount[0]?.count ?? 0,
        serviceRequestCount: requestCount[0]?.count ?? 0,
        notifications,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Admin notification fetch error:", error);
    return NextResponse.json(
      { message: "Could not load admin notifications." },
      { status: 500 },
    );
  }
}
