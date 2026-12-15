import { z } from "zod";

export const couponInputSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(2)
      .max(40)
      .regex(/^[A-Za-z0-9_-]+$/, "Use letters, numbers, hyphens, or underscores." )
      .transform((value) => value.toUpperCase()),
    benefitType: z.enum(["discount", "free_gift"]),
    discountPercent: z.number().int().min(0).max(100),
    minimumSubtotalPaise: z.number().int().min(100).max(100_000_000),
    giftProductId: z.string().min(1).nullable(),
    isActive: z.boolean().default(true),
  })
  .superRefine((coupon, context) => {
    if (coupon.benefitType === "discount" && coupon.discountPercent < 1) {
      context.addIssue({ code: "custom", path: ["discountPercent"], message: "Enter a discount from 1% to 100%." });
    }
    if (coupon.benefitType === "free_gift" && !coupon.giftProductId) {
      context.addIssue({ code: "custom", path: ["giftProductId"], message: "Choose a gift product." });
    }
    if (coupon.benefitType === "discount" && coupon.giftProductId) {
      context.addIssue({ code: "custom", path: ["giftProductId"], message: "Discount coupons cannot include a gift product." });
    }
    if (coupon.benefitType === "free_gift" && coupon.discountPercent !== 0) {
      context.addIssue({ code: "custom", path: ["discountPercent"], message: "Free gift coupons cannot also apply a percentage discount." });
    }
  })
  .strict();
