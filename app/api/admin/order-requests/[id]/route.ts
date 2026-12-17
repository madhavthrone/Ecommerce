import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin, requireSameOrigin } from "@/lib/admin-api";
import { recordAdminAudit } from "@/lib/audit-log";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";

const decisionSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
});

class InvalidRequestDecision extends Error {}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  const admin = await requireAdmin(request.headers);
  if (admin instanceof Response) return admin;
  const rate = consumeRateLimit(`admin-order-request:${admin.userId}`, 40, 60_000);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid request decision." }, { status: 400 });
  }
  const parsed = decisionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Choose approve or reject." }, { status: 400 });
  }
  const { id } = await context.params;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const item = await tx.orderServiceRequest.findUnique({
        where: { id },
        include: {
          order: {
            select: { status: true, paymentStatus: true, codAdvancePaise: true },
          },
        },
      });
      if (!item) throw new InvalidRequestDecision("Order request not found.");
      if (item.status !== "pending") {
        throw new InvalidRequestDecision("This request has already been reviewed.");
      }

      const decided = await tx.orderServiceRequest.updateMany({
        where: { id: item.id, status: "pending" },
        data: { status: parsed.data.decision, updatedAt: new Date() },
      });
      if (decided.count !== 1) {
        throw new InvalidRequestDecision("This request has already been reviewed.");
      }

      if (parsed.data.decision === "approved" && item.kind === "cancellation") {
        if (
          !["paid", "confirmed"].includes(item.order.status) ||
          !["paid", "cod_due"].includes(item.order.paymentStatus)
        ) {
          throw new InvalidRequestDecision(
            "The order can no longer be cancelled at this fulfilment stage.",
          );
        }
        const now = new Date();
        const cancelled = await tx.order.updateMany({
          where: {
            id: item.orderId,
            status: { in: ["paid", "confirmed"] },
            paymentStatus: { in: ["paid", "cod_due"] },
          },
          data: {
            status: "cancelled",
            paymentStatus:
              item.order.paymentStatus === "paid" || item.order.codAdvancePaise > 0
                ? "refund_pending"
                : "cod_cancelled",
            updatedAt: now,
          },
        });
        if (cancelled.count !== 1) {
          throw new InvalidRequestDecision(
            "The order can no longer be cancelled at this fulfilment stage.",
          );
        }
        const orderItems = await tx.orderItem.findMany({
          where: { orderId: item.orderId, productId: { not: null } },
          select: { productId: true, quantity: true },
        });
        for (const orderItem of orderItems) {
          if (!orderItem.productId) continue;
          await tx.product.update({
            where: { id: orderItem.productId },
            data: {
              stock: { increment: orderItem.quantity },
              updatedAt: now,
            },
          });
        }
      }
      return { id: item.id, kind: item.kind, status: parsed.data.decision };
    });

    recordAdminAudit({
      adminUserId: admin.userId,
      action: `order_request_${result.status}`,
      resourceType: "order",
      resourceId: result.id,
      metadata: { kind: result.kind },
    });
    return NextResponse.json({ request: result });
  } catch (error) {
    if (error instanceof InvalidRequestDecision) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    console.error("Admin order request decision error:", error);
    return NextResponse.json(
      { message: "Could not update this order request." },
      { status: 500 },
    );
  }
}
