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

  const items = await prisma.wishlistItem.findMany({
    where: {
      userId: customer.userId,
      product: {
        isActive: true,
        productCategories: { some: { category: { isActive: true } } },
      },
    },
    orderBy: { createdAt: "desc" },
    select: {
      product: {
        select: {
          id: true,
          name: true,
          slug: true,
          sku: true,
          description: true,
          pricePaise: true,
          compareAtPricePaise: true,
          stock: true,
          featured: true,
          category: { select: { name: true, slug: true } },
          images: {
            orderBy: { position: "asc" },
            select: { url: true, altText: true },
          },
        },
      },
    },
  });

  return NextResponse.json(
    {
      products: items.map(({ product }) => toStoreProduct(product)),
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
      productCategories: { some: { category: { isActive: true } } },
    },
    select: { id: true },
  });

  if (!product) {
    return NextResponse.json(
      { message: "This product is no longer available." },
      { status: 404 },
    );
  }

  await prisma.wishlistItem.upsert({
    where: {
      userId_productId: {
        userId: customer.userId,
        productId: product.id,
      },
    },
    update: {},
    create: {
      id: randomUUID(),
      userId: customer.userId,
      productId: product.id,
    },
  });

  return NextResponse.json({ productId: product.id });
}
