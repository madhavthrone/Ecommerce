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
    const records = await prisma.productReview.findMany({
      where: { status: "approved", isTest: false },
      orderBy: { createdAt: "desc" },
      take: limit,
      select: {
        id: true,
        rating: true,
        body: true,
        user: { select: { name: true } },
      },
    });
    return records.map((review) => ({
      id: review.id,
      rating: review.rating,
      body: review.body,
      reviewerName: review.user.name,
    }));
  } catch (error) {
    console.error("Public reviews fetch error:", error);
    return [];
  }
}
