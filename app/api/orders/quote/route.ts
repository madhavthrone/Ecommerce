import { NextResponse } from "next/server";
import { requireSameOrigin } from "@/lib/admin-api";
import { requireCustomer } from "@/lib/order-session";
import { quoteOrderSchema } from "@/lib/order-validation";
import { prisma } from "@/lib/prisma";
import { getStoreSettings } from "@/lib/store-settings";
import { calculateCouponDiscountPaise, getCouponOffers } from "@/lib/coupons";
import {
  calculateShippingPaise,
  MAX_ORDER_TOTAL_PAISE,
} from "@/lib/shipping";
import { consumeRateLimit } from "@/lib/rate-limit";
import { formatPrice } from "@/lib/store-data";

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
  const couponOffers = await getCouponOffers(subtotalPaise, prisma);
  const selectedCoupon = parsed.data.couponCode
    ? couponOffers.find((coupon) => coupon.code === parsed.data.couponCode)
    : undefined;
  const selectedGiftQuantity = selectedCoupon?.giftProduct
    ? quantities.get(selectedCoupon.giftProduct.id) ?? 0
    : 0;
  const selectedGiftAvailable = Boolean(
    selectedCoupon?.benefitType === "free_gift" &&
    selectedCoupon.giftProduct &&
    selectedCoupon.giftProduct.stock > selectedGiftQuantity,
  );
  const couponError = parsed.data.couponCode
    ? !selectedCoupon
      ? "This coupon is unavailable. Choose another offer."
      : !selectedCoupon.isEligible
        ? `Add ${formatPrice(selectedCoupon.remainingPaise)} more to use ${selectedCoupon.code}.`
        : selectedCoupon.benefitType === "free_gift" && !selectedGiftAvailable
          ? "This gift is currently unavailable. Choose another offer."
        : ""
    : "";
  const couponApplied = Boolean(selectedCoupon?.isEligible && (selectedCoupon.benefitType !== "free_gift" || selectedGiftAvailable));
  const discountPaise = selectedCoupon?.benefitType === "discount" && couponApplied
    ? calculateCouponDiscountPaise(subtotalPaise, selectedCoupon.discountPercent)
    : 0;
  const giftItem = couponApplied && selectedCoupon?.benefitType === "free_gift" && selectedCoupon.giftProduct
    ? { id: selectedCoupon.giftProduct.id, name: selectedCoupon.giftProduct.name, slug: "", image: selectedCoupon.giftProduct.image, imageAlt: selectedCoupon.giftProduct.name, unitPricePaise: 0, quantity: 1, lineTotalPaise: 0, inStock: true, isFreeGift: true }
    : null;
  if (giftItem) items.push(giftItem);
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
    discountPaise,
    couponCode: couponApplied ? selectedCoupon!.code : null,
    couponPercent: couponApplied && selectedCoupon?.benefitType === "discount" ? selectedCoupon.discountPercent : null,
    couponError,
    coupons: couponOffers.map((coupon) => ({
      ...coupon,
      giftAvailable: coupon.benefitType !== "free_gift" || Boolean(coupon.giftProduct && coupon.giftProduct.stock > (quantities.get(coupon.giftProduct.id) ?? 0)),
    })),
    totalPaise: subtotalPaise - discountPaise + shippingPaise,
    allInStock: items.every((item) => item.inStock),
    shippingPolicy: {
      ...shippingPolicy,
    },
  });
}
