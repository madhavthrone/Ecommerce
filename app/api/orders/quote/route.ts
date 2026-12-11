import { NextResponse } from "next/server";
import { requireSameOrigin } from "@/lib/admin-api";
import { requireCustomer } from "@/lib/order-session";
import { quoteOrderSchema } from "@/lib/order-validation";
import { prisma } from "@/lib/prisma";
import { getStoreSettings } from "@/lib/store-settings";
import {
  calculateShippingPaise,
  MAX_ORDER_TOTAL_PAISE,
} from "@/lib/shipping";
import { consumeRateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  const customer = await requireCustomer(request.headers);
  if (customer instanceof Response) return customer;
  const rate = consumeRateLimit(`order-quote:${customer.userId}`, 30, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { message: "Too many checkout refreshes. Please wait a moment." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid checkout request." }, { status: 400 });
  }
  const parsed = quoteOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Your cart is empty or invalid." }, { status: 400 });
  }

  const quantities = new Map<string, number>();
  for (const item of parsed.data.items) {
    const quantity = (quantities.get(item.productId) ?? 0) + item.quantity;
    if (quantity > 10) {
      return NextResponse.json(
        { message: "Choose no more than 10 of each product." },
        { status: 400 },
      );
    }
    quantities.set(item.productId, quantity);
  }

  const products = await prisma.product.findMany({
    where: {
      id: { in: [...quantities.keys()] },
      isActive: true,
      category: { isActive: true },
    },
    select: {
      id: true,
      name: true,
      slug: true,
      pricePaise: true,
      stock: true,
      images: {
        orderBy: { position: "asc" },
        take: 1,
        select: { url: true, altText: true },
      },
    },
  });
  if (products.length !== quantities.size) {
    return NextResponse.json(
      { message: "One or more products are no longer available." },
      { status: 409 },
    );
  }

  const items = products.map((product) => {
    const quantity = quantities.get(product.id)!;
    return {
      id: product.id,
      name: product.name,
      slug: product.slug,
      image: product.images[0]?.url ?? "",
      imageAlt: product.images[0]?.altText ?? product.name,
      unitPricePaise: product.pricePaise,
      quantity,
      lineTotalPaise: product.pricePaise * quantity,
      inStock: product.stock >= quantity,
    };
  });
  const subtotalPaise = items.reduce((total, item) => total + item.lineTotalPaise, 0);
  const storeSettings = await getStoreSettings();
  const shippingPolicy = {
    deliveryChargePaise: storeSettings.deliveryChargePaise,
    freeShippingThresholdPaise: storeSettings.freeShippingThresholdPaise,
  };
  const shippingPaise = calculateShippingPaise(subtotalPaise, shippingPolicy);
  if (subtotalPaise + shippingPaise > MAX_ORDER_TOTAL_PAISE) {
    return NextResponse.json(
      { message: "This cart exceeds the maximum order value." },
      { status: 400 },
    );
  }

  return NextResponse.json({
    items,
    subtotalPaise,
    shippingPaise,
    totalPaise: subtotalPaise + shippingPaise,
    allInStock: items.every((item) => item.inStock),
    shippingPolicy: {
      isSample: true,
      reminder: "Confirm delivery charges before launch.",
      ...shippingPolicy,
    },
  });
}
