import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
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
    await prisma.$transaction(async (tx) => {
      const activeProducts = await tx.product.findMany({
        where: {
          id: { in: productIds },
          isActive: true,
          category: { isActive: true },
        },
        select: { id: true },
      });

      await tx.wishlistItem.createMany({
        data: activeProducts.map((product) => ({
          id: randomUUID(),
          userId: customer.userId,
          productId: product.id,
        })),
        skipDuplicates: true,
      });
    }, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  }

  return NextResponse.json({ received: productIds.length });
}
