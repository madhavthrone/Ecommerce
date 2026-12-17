import type { Prisma, PrismaClient } from "@prisma/client";

type CouponReader = Pick<PrismaClient, "coupon"> | Pick<Prisma.TransactionClient, "coupon">;

export type CouponOffer = {
  id: string;
  code: string;
  discountPercent: number;
  minimumSubtotalPaise: number;
  freeGiftName: string | null;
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
      discountPercent: true,
      minimumSubtotalPaise: true,
      freeGiftName: true,
    },
  });

  return coupons.map((coupon) => ({
    id: coupon.id,
    code: coupon.code,
    discountPercent: coupon.discountPercent,
    minimumSubtotalPaise: coupon.minimumSubtotalPaise,
    freeGiftName: coupon.freeGiftName,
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
