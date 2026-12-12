import { hasDatabaseEnvironment } from "@/lib/auth-env";
import { prisma } from "@/lib/prisma";

export type PublicReview = {
  id: string;
  rating: number;
  body: string;
  reviewerName: string;
};

export async function listPublicReviews(limit = 3): Promise<PublicReview[]> {
  if (!hasDatabaseEnvironment()) return [];

  try {
    return await prisma.$queryRaw<PublicReview[]>`
      SELECT r."id", r."rating", r."body",
        u."name" AS "reviewerName"
      FROM "ProductReview" r
      JOIN "user" u ON u."id" = r."userId"
      WHERE r."status" = 'approved' AND r."isTest" = false
      ORDER BY r."createdAt" DESC
      LIMIT ${limit}
    `;
  } catch (error) {
    console.error("Public reviews fetch error:", error);
    return [];
  }
}
