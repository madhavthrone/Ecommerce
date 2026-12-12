import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { hasAuthEnvironment, hasDatabaseEnvironment } from "@/lib/auth-env";
import { isAccountAvailable } from "@/lib/account-access";
import { requireCustomer } from "@/lib/order-session";
import { productReviewSchema } from "@/lib/review-validation";
import { requireSameOrigin } from "@/lib/admin-api";
import { prisma } from "@/lib/prisma";
import {
  consumeRateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/rate-limit";

type RouteContext = {
  params: Promise<Record<string, string>>;
};

type ReviewRow = {
  id: string;
  rating: number;
  body: string;
  reviewerName: string;
  createdAt: Date;
  isTest: boolean;
};

class ReviewRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function GET(
  request: Request,
  context: RouteContext,
) {
  const rate = consumeRateLimit(
    `product-reviews:${getClientIp(request.headers)}`,
    60,
    60_000,
  );
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds);

  if (!hasDatabaseEnvironment()) {
    return NextResponse.json(
      { message: "Product reviews are not configured." },
      { status: 503 },
    );
  }

  const { slug } = await context.params;
  try {
    const product = await prisma.product.findFirst({
      where: {
        slug,
        isActive: true,
        category: { isActive: true },
      },
      select: { id: true },
    });
    if (!product) {
      return NextResponse.json({ message: "Product not found." }, { status: 404 });
    }

    const [records, summary] = await Promise.all([
      prisma.productReview.findMany({
        where: { productId: product.id, status: "approved" },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: {
          id: true,
          rating: true,
          body: true,
          createdAt: true,
          isTest: true,
          user: { select: { name: true } },
        },
      }),
      prisma.productReview.aggregate({
        where: {
          productId: product.id,
          status: "approved",
          isTest: false,
        },
        _count: { _all: true },
        _avg: { rating: true },
      }),
    ]);
    const reviews: ReviewRow[] = records.map((review) => ({
      id: review.id,
      rating: review.rating,
      body: review.body,
      reviewerName: review.user.name.split(/\s+/)[0] || review.user.name,
      createdAt: review.createdAt,
      isTest: review.isTest,
    }));

    let signedIn = false;
    let canReview = false;
    let existingReview:
      | { rating: number; body: string; status: string }
      | null = null;
    if (hasAuthEnvironment()) {
      const { auth } = await import("@/lib/auth");
      const session = await auth.api.getSession({ headers: request.headers });
      if (
        session?.user.emailVerified &&
        (await isAccountAvailable(session.user.id))
      ) {
        signedIn = true;
        const [eligibleOrder, customerReview] = await Promise.all([
          prisma.order.findFirst({
            where: {
              userId: session.user.id,
              status: "fulfilled",
              paymentStatus: "paid",
              items: { some: { productId: product.id } },
            },
            select: { id: true },
          }),
          prisma.productReview.findUnique({
            where: {
              userId_productId: {
                userId: session.user.id,
                productId: product.id,
              },
            },
            select: { rating: true, body: true, status: true },
          }),
        ]);
        canReview = Boolean(eligibleOrder);
        existingReview = customerReview;
      }
    }

    return NextResponse.json(
      {
        reviews,
        total: summary._count._all,
        averageRating:
          summary._avg.rating === null
            ? null
            : Math.round(summary._avg.rating * 10) / 10,
        signedIn,
        canReview,
        existingReview,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Product reviews fetch error:", error);
    return NextResponse.json(
      { message: "Could not load product reviews right now." },
      { status: 500 },
    );
  }
}

export async function POST(
  request: Request,
  context: RouteContext,
) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  const customer = await requireCustomer(request.headers);
  if (customer instanceof Response) return customer;

  const rate = consumeRateLimit(`product-review:${customer.userId}`, 5, 60 * 60_000);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid review request." }, { status: 400 });
  }
  const parsed = productReviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: "Enter a rating from 1 to 5 and a review of 10 to 2,000 characters." },
      { status: 400 },
    );
  }

  const { slug } = await context.params;
  try {
    const result = await prisma.$transaction(async (tx) => {
      const product = await tx.product.findFirst({
        where: {
          slug,
          isActive: true,
          category: { isActive: true },
        },
        select: { id: true },
      });
      if (!product) throw new ReviewRequestError("Product not found.", 404);

      const order = await tx.order.findFirst({
        where: {
          userId: customer.userId,
          status: "fulfilled",
          paymentStatus: "paid",
          items: { some: { productId: product.id } },
        },
        orderBy: { createdAt: "desc" },
        select: { id: true },
      });
      if (!order) {
        throw new ReviewRequestError(
          "A completed, paid order is required before reviewing this product.",
          403,
        );
      }

      const existing = await tx.productReview.findUnique({
        where: {
          userId_productId: {
            userId: customer.userId,
            productId: product.id,
          },
        },
        select: { id: true, status: true },
      });
      if (existing && existing.status !== "rejected") {
        throw new ReviewRequestError(
          "You have already submitted a review for this product.",
          409,
        );
      }
      const review = existing
        ? await tx.productReview.update({
            where: { id: existing.id },
            data: {
              orderId: order.id,
              rating: parsed.data.rating,
              body: parsed.data.body,
              status: "pending",
              isTest: false,
            },
            select: { id: true },
          })
        : await tx.productReview.create({
            data: {
              id: randomUUID(),
              productId: product.id,
              userId: customer.userId,
              orderId: order.id,
              rating: parsed.data.rating,
              body: parsed.data.body,
              status: "pending",
              isTest: false,
            },
            select: { id: true },
          });
      return review;
    });

    return NextResponse.json(
      { review: { id: result.id, status: "pending" } },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof ReviewRequestError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error("Product review submission error:", error);
    return NextResponse.json(
      { message: "Could not submit your review right now." },
      { status: 500 },
    );
  }
}
