import { z } from "zod";

export const orderReferenceSchema = z.uuid("Invalid order reference.");

export const trackingUrlSchema = z
  .string()
  .trim()
  .max(2048, "Tracking URLs must be 2048 characters or fewer.")
  .refine((value) => {
    if (!value) return true;
    try {
      const url = new URL(value);
      return (
        url.protocol === "https:" &&
        Boolean(url.hostname) &&
        !url.username &&
        !url.password
      );
    } catch {
      return false;
    }
  }, "Enter a valid HTTPS tracking URL.");

export const addressSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Enter recipient full name (at least 2 characters).")
    .max(100, "Name must be 100 characters or fewer."),
  phone: z
    .string()
    .trim()
    .regex(
      /^\+?[0-9()\s-]{7,20}$/,
      "Enter a valid phone number (7–20 digits).",
    ),
  addressLine1: z
    .string()
    .trim()
    .min(4, "Enter a street address (at least 4 characters).")
    .max(180, "Address line 1 must be 180 characters or fewer."),
  addressLine2: z
    .string()
    .trim()
    .max(180, "Address line 2 must be 180 characters or fewer.")
    .default(""),
  city: z
    .string()
    .trim()
    .min(2, "Enter a city (at least 2 characters).")
    .max(100, "City must be 100 characters or fewer."),
  region: z
    .string()
    .trim()
    .min(2, "Enter a state or region (at least 2 characters).")
    .max(100, "State or region must be 100 characters or fewer."),
  postalCode: z
    .string()
    .trim()
    .regex(
      /^[A-Za-z0-9 -]{3,12}$/,
      "Enter a valid postal code (3–12 characters).",
    ),
  country: z
    .string()
    .trim()
    .min(2, "Enter a country (at least 2 characters).")
    .max(80, "Country must be 80 characters or fewer."),
});

export const orderItemsSchema = z
  .array(
    z.object({
      productId: z.string().trim().min(1).max(80),
      quantity: z.number().int().min(1).max(10),
    }),
  )
  .min(1, "Your bag must include at least one item.")
  .max(20, "Orders can include up to 20 distinct items.");

const couponCodeSchema = z
  .string()
  .trim()
  .max(40)
  .transform((value) => value.toUpperCase());

export const quoteOrderSchema = z.object({
  items: orderItemsSchema,
  couponCode: couponCodeSchema.optional(),
});

export const createOrderSchema = z.object({
  idempotencyKey: z.uuid(),
  expectedCodAdvancePaise: z.number().int().nonnegative().optional(),
  paymentMethod: z.enum(["razorpay", "cash_on_delivery"]).default("razorpay"),
  items: orderItemsSchema,
  couponCode: couponCodeSchema.optional(),
  address: addressSchema,
});
