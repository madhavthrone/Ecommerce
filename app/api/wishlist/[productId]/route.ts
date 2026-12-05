import { NextResponse } from "next/server";
import { requireSameOrigin } from "@/lib/admin-api";
import { requireCustomer } from "@/lib/order-session";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ productId: string }> },
) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  const customer = await requireCustomer(request.headers);
  if (customer instanceof Response) return customer;

  const rate = consumeRateLimit(`wishlist:${customer.userId}`, 40, 60_000);
  if (!rate.allowed) {
    return rateLimitResponse(rate.retryAfterSeconds);
  }

  const { productId } = await context.params;
  await prisma.$executeRaw`
    DELETE FROM "WishlistItem"
    WHERE "userId" = ${customer.userId} AND "productId" = ${productId}
  `;

  return NextResponse.json(
    { productId, removed: true },
    { headers: { "Cache-Control": "no-store" } },
  );
}
