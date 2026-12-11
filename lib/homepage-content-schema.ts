import { z } from "zod";

export const homepageImagePathSchema = z
  .string()
  .trim()
  .min(1)
  .max(2048)
  .regex(/^(?:\/(?:uploads|products)\/[^?#]+|https:\/\/res\.cloudinary\.com\/[^/?#]+\/image\/upload\/[^?#]+)$/)
  .refine((value) => !value.split("/").includes(".."));

const homepageCarouselSlideSchema = z
  .object({
    imageUrl: homepageImagePathSchema,
    altText: z
      .string()
      .trim()
      .min(1, "Add an image description for each carousel slide.")
      .max(200),
    isActive: z.boolean(),
  })
  .strict();

export const homepageCarouselUpdateSchema = z
  .object({
    slides: z.array(homepageCarouselSlideSchema).max(8),
  })
  .strict();

export type HomepageCarouselSlide = {
  id: string;
  imageUrl: string;
  altText: string;
  position: number;
  isActive: boolean;
};
