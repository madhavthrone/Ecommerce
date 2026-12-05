import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSameOrigin } from "@/lib/admin-api";
import { requireCustomer } from "@/lib/order-session";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { toStoreProduct } from "@/lib/catalog";

const wishlistItemSchema = z.object({
  productId: z.string().trim().min(1).max(100),
});

export async function GET(request: Request) {
  const customer = await requireCustomer(request.headers);
  if (customer instanceof Response) return customer;

  const items = await prisma.$queryRaw<Array<{
    id: string;
    name: string;
    slug: string;
    sku: string;
    description: string;
    pricePaise: number;
    compareAtPricePaise: number | null;
    stock: number;
    featured: boolean;
    category: { name: string; slug: string };
    images: { url: string; altText: string }[];
  }>>`
    SELECT p."id", p."name", p."slug", p."sku", p."description", p."pricePaise",
      p."compareAtPricePaise", p."stock", p."featured",
      json_build_object('name', c."name", 'slug', c."slug") AS "category",
      COALESCE((
        SELECT json_agg(
          json_build_object('url', image."url", 'altText', image."altText")
          ORDER BY image."position"
        )
        FROM "ProductImage" image
        WHERE image."productId" = p."id"
      ), '[]'::json) AS "images"
    FROM "WishlistItem" item
    INNER JOIN "Product" p ON p."id" = item."productId" AND p."isActive" = true
    INNER JOIN "Category" c ON c."id" = p."categoryId" AND c."isActive" = true
    WHERE item."userId" = ${customer.userId}
    ORDER BY item."createdAt" DESC
  `;

  return NextResponse.json(
    {
      products: items.map((item) => toStoreProduct(item)),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  const customer = await requireCustomer(request.headers);
  if (customer instanceof Response) return customer;

  const rate = consumeRateLimit(`wishlist:${customer.userId}`, 40, 60_000);
  if (!rate.allowed) {
    return rateLimitResponse(rate.retryAfterSeconds);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: "Invalid wishlist request." },
      { status: 400 },
    );
  }

  const parsed = wishlistItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: "Choose a valid product to save." },
      { status: 400 },
    );
  }

  const product = await prisma.product.findFirst({
    where: {
      id: parsed.data.productId,
      isActive: true,
      category: { isActive: true },
    },
    select: { id: true },
  });

  if (!product) {
    return NextResponse.json(
      { message: "This product is no longer available." },
      { status: 404 },
    );
  }

  await prisma.$executeRaw`
    INSERT INTO "WishlistItem" ("id", "userId", "productId", "createdAt")
    VALUES (${randomUUID()}, ${customer.userId}, ${product.id}, NOW())
    ON CONFLICT ("userId", "productId") DO NOTHING
  `;

  return NextResponse.json({ productId: product.id });
}
