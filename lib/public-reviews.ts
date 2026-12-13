import { hasDatabaseEnvironment } from "@/lib/auth-env";
import { prisma } from "@/lib/prisma";

export type PublicReview = {
  id: string;
  rating: number;
  body: string;
  reviewerName: string;
};

export type PublicProductRatingSummary = {
  total: number;
  averageRating: number | null;
};

export function normalizePublicProductRatingSummary(
  total: number,
  averageRating: number | null,
): PublicProductRatingSummary {
  return {
    total,
    averageRating:
      total > 0 && averageRating !== null
        ? Math.round(averageRating * 10) / 10
        : null,
  };
}

export async function getPublicProductRatingSummary(
  productId: string,
): Promise<PublicProductRatingSummary> {
  if (!hasDatabaseEnvironment()) {
    return normalizePublicProductRatingSummary(0, null);
  }

  const summary = await prisma.productReview.aggregate({
    where: { productId, status: "approved", isTest: false },
    _count: { _all: true },
    _avg: { rating: true },
  });

  return normalizePublicProductRatingSummary(
    summary._count._all,
    summary._avg.rating,
  );
}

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
