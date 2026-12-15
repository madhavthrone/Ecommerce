import type { Prisma, PrismaClient } from "@prisma/client";

type CouponReader = Pick<PrismaClient, "coupon"> | Pick<Prisma.TransactionClient, "coupon">;

export type CouponOffer = {
  id: string;
  code: string;
  benefitType: "discount" | "free_gift";
  discountPercent: number;
  minimumSubtotalPaise: number;
  giftProduct: null | { id: string; name: string; image: string; pricePaise: number; stock: number };
  isEligible: boolean;
  remainingPaise: number;
};

export async function getCouponOffers(
  subtotalPaise: number,
  database: CouponReader,
): Promise<CouponOffer[]> {
  const coupons = await database.coupon.findMany({
    where: { isActive: true },
    orderBy: [{ minimumSubtotalPaise: "asc" }, { discountPercent: "desc" }],
    select: {
      id: true,
      code: true,
      benefitType: true,
      discountPercent: true,
      minimumSubtotalPaise: true,
      giftProduct: {
        select: {
          id: true,
          name: true,
          pricePaise: true,
          stock: true,
          isActive: true,
          category: { select: { isActive: true } },
          images: { orderBy: { position: "asc" }, take: 1, select: { url: true } },
        },
      },
    },
  });

  return coupons.map((coupon) => ({
    id: coupon.id,
    code: coupon.code,
    benefitType: coupon.benefitType as CouponOffer["benefitType"],
    discountPercent: coupon.discountPercent,
    minimumSubtotalPaise: coupon.minimumSubtotalPaise,
    giftProduct: coupon.giftProduct && coupon.giftProduct.isActive && coupon.giftProduct.category.isActive ? {
      id: coupon.giftProduct.id,
      name: coupon.giftProduct.name,
      image: coupon.giftProduct.images[0]?.url ?? "",
      pricePaise: coupon.giftProduct.pricePaise,
      stock: coupon.giftProduct.stock,
    } : null,
    isEligible: subtotalPaise >= coupon.minimumSubtotalPaise,
    remainingPaise: Math.max(0, coupon.minimumSubtotalPaise - subtotalPaise),
  }));
}

export function calculateCouponDiscountPaise(
  subtotalPaise: number,
  discountPercent: number,
) {
  return Math.floor((subtotalPaise * discountPercent) / 100);
}
