import { z } from "zod";

export const productReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  body: z.string().trim().min(10).max(2000),
});

export const reviewModerationSchema = z
  .object({
    status: z.enum(["approved", "rejected"]).optional(),
    isTest: z.boolean().optional(),
  })
  .refine((value) => value.status !== undefined || value.isTest !== undefined);
