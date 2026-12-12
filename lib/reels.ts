import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";

export const getActiveStoreReels = unstable_cache(
  async () => {
    try {
      return await prisma.reel.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        select: {
          id: true,
          shortcode: true,
          url: true,
          title: true,
          caption: true,
          sortOrder: true,
        },
      });
    } catch {
      return [];
    }
  },
  ["active-store-reels"],
  { revalidate: 60, tags: ["store-reels"] },
);
