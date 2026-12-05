import { NextResponse } from "next/server";
import { requireSameOrigin } from "@/lib/admin-api";
import { requireCustomer } from "@/lib/order-session";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  const customer = await requireCustomer(request.headers);
  if (customer instanceof Response) return customer;

  const rate = consumeRateLimit(`addresses:${customer.userId}`, 12, 60_000);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds);

  const { id } = await context.params;
  if (!id.trim() || id.length > 100) {
    return NextResponse.json(
      { message: "Choose a valid saved address." },
      { status: 400 },
    );
  }

  const deleted = await prisma.$executeRaw`
    DELETE FROM "Address"
    WHERE "id" = ${id} AND "userId" = ${customer.userId}
  `;
  if (deleted === 0) {
    return NextResponse.json(
      { message: "Saved address not found." },
      { status: 404 },
    );
  }

  return NextResponse.json({ deleted: true });
}
