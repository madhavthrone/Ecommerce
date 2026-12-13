import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-api";
import { prisma } from "@/lib/prisma";

const attentionOrderWhere = {
  status: { in: ["paid", "confirmed", "processing", "payment_review"] },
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
      prisma.productReview.findMany({
        where: { status: "pending" },
        orderBy: { createdAt: "desc" },
        take: 100,
        select: {
          id: true,
          rating: true,
          createdAt: true,
          product: { select: { name: true } },
          user: { select: { name: true } },
        },
      }),
      prisma.productReview.count({ where: { status: "pending" } }),
      prisma.orderServiceRequest.findMany({
        where: { status: "pending" },
        orderBy: { createdAt: "desc" },
        take: 100,
        select: {
          id: true,
          kind: true,
          reason: true,
          createdAt: true,
          order: { select: { customerName: true, publicReference: true } },
        },
      }),
      prisma.orderServiceRequest.count({ where: { status: "pending" } }),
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
        detail: `${review.product.name} · ${review.user.name} · ${review.rating}/5`,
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
        detail: `${item.order.customerName} · Order ${item.order.publicReference} · ${item.reason}`,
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
        reviewCount,
        serviceRequestCount: requestCount,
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
