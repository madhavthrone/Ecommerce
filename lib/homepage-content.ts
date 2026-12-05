import { hasDatabaseEnvironment } from "@/lib/auth-env";
import { prisma } from "@/lib/prisma";
import type { HomepageCarouselSlide } from "@/lib/homepage-content-schema";

export {
  homepageCarouselUpdateSchema,
  type HomepageCarouselSlide,
} from "@/lib/homepage-content-schema";

export async function getPublicHomepageCarouselSlides() {
  if (!hasDatabaseEnvironment()) return [];
  return prisma.$queryRaw<HomepageCarouselSlide[]>`
    SELECT "id", "imageUrl", "altText", "position", "isActive"
    FROM "HomeCarouselSlide"
    WHERE "isActive" = true
    ORDER BY "position" ASC, "createdAt" ASC
  `;
}

async function readHomepageSlides(includeInactiveSlides: boolean) {
  if (!hasDatabaseEnvironment()) {
    return { slides: [] };
  }

  const slides = includeInactiveSlides
    ? await prisma.$queryRaw<HomepageCarouselSlide[]>`
        SELECT "id", "imageUrl", "altText", "position", "isActive"
        FROM "HomeCarouselSlide"
        ORDER BY "position" ASC, "createdAt" ASC
      `
    : await prisma.$queryRaw<HomepageCarouselSlide[]>`
        SELECT "id", "imageUrl", "altText", "position", "isActive"
        FROM "HomeCarouselSlide"
        WHERE "isActive" = true
        ORDER BY "position" ASC, "createdAt" ASC
      `;

  return { slides };
}

export async function getAdminHomepageContent() {
  return readHomepageSlides(true);
}
