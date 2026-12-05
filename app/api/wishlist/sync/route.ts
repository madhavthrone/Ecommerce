import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSameOrigin } from "@/lib/admin-api";
import { requireCustomer } from "@/lib/order-session";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";

const syncSchema = z.object({
  productIds: z.array(z.string().trim().min(1).max(100)).max(100),
});

export async function POST(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  const customer = await requireCustomer(request.headers);
  if (customer instanceof Response) return customer;

  const rate = consumeRateLimit(`wishlist:${customer.userId}`, 40, 60_000);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: "Invalid wishlist sync request." },
      { status: 400 },
    );
  }

  const parsed = syncSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: "Choose valid products to sync to your wishlist." },
      { status: 400 },
    );
  }

  const productIds = [...new Set(parsed.data.productIds)];
  if (productIds.length > 0) {
    const requestedItems = productIds.map((productId) =>
      Prisma.sql`(${randomUUID()}, ${productId})`,
    );
    await prisma.$executeRaw`
      WITH requested ("id", "productId") AS (
        VALUES ${Prisma.join(requestedItems)}
      )
      INSERT INTO "WishlistItem" ("id", "userId", "productId", "createdAt")
      SELECT requested."id", ${customer.userId}, p."id", NOW()
      FROM requested
      INNER JOIN "Product" p ON p."id" = requested."productId"
        AND p."isActive" = true
      INNER JOIN "Category" c ON c."id" = p."categoryId" AND c."isActive" = true
      ON CONFLICT ("userId", "productId") DO NOTHING
    `;
  }

  return NextResponse.json({ received: productIds.length });
}
