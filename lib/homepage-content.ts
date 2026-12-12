import { hasDatabaseEnvironment } from "@/lib/auth-env";
import { prisma } from "@/lib/prisma";

export {
  homepageCarouselUpdateSchema,
  type HomepageCarouselSlide,
} from "@/lib/homepage-content-schema";

export async function getPublicHomepageCarouselSlides() {
  if (!hasDatabaseEnvironment()) return [];
  return prisma.homeCarouselSlide.findMany({
    where: { isActive: true },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
  });
}

async function readHomepageSlides(includeInactiveSlides: boolean) {
  if (!hasDatabaseEnvironment()) {
    return { slides: [] };
  }

  const slides = await prisma.homeCarouselSlide.findMany({
    where: includeInactiveSlides ? undefined : { isActive: true },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
  });

  return { slides };
}

export async function getAdminHomepageContent() {
  return readHomepageSlides(true);
}
