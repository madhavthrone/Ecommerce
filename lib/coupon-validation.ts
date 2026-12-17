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
    discountPercent: z.number().int().min(1).max(100),
    minimumSubtotalPaise: z.number().int().min(100).max(100_000_000),
    freeGiftName: z.string().trim().max(255).nullable(),
    isActive: z.boolean().default(true),
  })
  .strict();
