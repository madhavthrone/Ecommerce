import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin, requireSameOrigin } from "@/lib/admin-api";
import { recordAdminAudit } from "@/lib/audit-log";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";

const decisionSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
});

type LockedRequest = {
  id: string;
  orderId: string;
  kind: string;
  status: string;
  orderStatus: string;
  paymentStatus: string;
};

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
      const rows = await tx.$queryRaw<LockedRequest[]>`
        SELECT r."id", r."orderId", r."kind", r."status",
          o."status" AS "orderStatus", o."paymentStatus"
        FROM "OrderServiceRequest" r
        JOIN "Order" o ON o."id" = r."orderId"
        WHERE r."id" = ${id}
        LIMIT 1
        FOR UPDATE OF r, o
      `;
      const item = rows[0];
      if (!item) throw new InvalidRequestDecision("Order request not found.");
      if (item.status !== "pending") {
        throw new InvalidRequestDecision("This request has already been reviewed.");
      }

      if (parsed.data.decision === "approved" && item.kind === "cancellation") {
        if (
          !["paid", "confirmed"].includes(item.orderStatus) ||
          !["paid", "cod_due"].includes(item.paymentStatus)
        ) {
          throw new InvalidRequestDecision(
            "The order can no longer be cancelled at this fulfilment stage.",
          );
        }
        await tx.$executeRaw`
          UPDATE "Order"
          SET "status" = 'cancelled',
            "paymentStatus" = CASE
              WHEN "paymentStatus" = 'paid' THEN 'refund_pending'
              ELSE 'cod_cancelled'
            END,
            "updatedAt" = NOW()
          WHERE "id" = ${item.orderId}
        `;
        const orderItems = await tx.$queryRaw<
          Array<{ productId: string; quantity: number }>
        >`
          SELECT "productId", "quantity"
          FROM "OrderItem"
          WHERE "orderId" = ${item.orderId} AND "productId" IS NOT NULL
          ORDER BY "productId" ASC
        `;
        for (const orderItem of orderItems) {
          await tx.$executeRaw`
            UPDATE "Product"
            SET "stock" = "stock" + ${orderItem.quantity}, "updatedAt" = NOW()
            WHERE "id" = ${orderItem.productId}
          `;
        }
      }

      await tx.$executeRaw`
        UPDATE "OrderServiceRequest"
        SET "status" = ${parsed.data.decision}, "updatedAt" = NOW()
        WHERE "id" = ${item.id} AND "status" = 'pending'
      `;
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
