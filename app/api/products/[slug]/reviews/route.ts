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
  context: RouteContext<"/api/products/[slug]/reviews">,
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
    const products = await prisma.$queryRaw<Array<{ id: string }>>`
      SELECT p."id"
      FROM "Product" p
      JOIN "Category" c ON c."id" = p."categoryId"
      WHERE p."slug" = ${slug} AND p."isActive" = true AND c."isActive" = true
      LIMIT 1
    `;
    const product = products[0];
    if (!product) {
      return NextResponse.json({ message: "Product not found." }, { status: 404 });
    }

    const [reviews, summaries] = await Promise.all([
      prisma.$queryRaw<ReviewRow[]>`
        SELECT r."id", r."rating", r."body",
          split_part(u."name", ' ', 1) AS "reviewerName",
          r."createdAt", r."isTest"
        FROM "ProductReview" r
        JOIN "user" u ON u."id" = r."userId"
        WHERE r."productId" = ${product.id} AND r."status" = 'approved'
        ORDER BY r."createdAt" DESC
        LIMIT 50
      `,
      prisma.$queryRaw<Array<{ total: number; averageRating: number | null }>>`
        SELECT COUNT(*)::int AS "total",
          ROUND(AVG("rating")::numeric, 1)::float8 AS "averageRating"
        FROM "ProductReview"
        WHERE "productId" = ${product.id} AND "status" = 'approved'
          AND "isTest" = false
      `,
    ]);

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
        const [eligibleOrders, customerReviews] = await Promise.all([
          prisma.$queryRaw<Array<{ eligible: boolean }>>`
            SELECT EXISTS (
              SELECT 1
              FROM "Order" o
              JOIN "OrderItem" i ON i."orderId" = o."id"
              WHERE o."userId" = ${session.user.id}
                AND o."status" = 'fulfilled'
                AND o."paymentStatus" = 'paid'
                AND i."productId" = ${product.id}
            ) AS "eligible"
          `,
          prisma.$queryRaw<
            Array<{ rating: number; body: string; status: string }>
          >`
            SELECT "rating", "body", "status"
            FROM "ProductReview"
            WHERE "userId" = ${session.user.id} AND "productId" = ${product.id}
            LIMIT 1
          `,
        ]);
        canReview = eligibleOrders[0]?.eligible ?? false;
        existingReview = customerReviews[0] ?? null;
      }
    }

    return NextResponse.json(
      {
        reviews,
        total: summaries[0]?.total ?? 0,
        averageRating: summaries[0]?.averageRating ?? null,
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
  context: RouteContext<"/api/products/[slug]/reviews">,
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
      const products = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT p."id"
        FROM "Product" p
        JOIN "Category" c ON c."id" = p."categoryId"
        WHERE p."slug" = ${slug} AND p."isActive" = true AND c."isActive" = true
        LIMIT 1
      `;
      const product = products[0];
      if (!product) throw new ReviewRequestError("Product not found.", 404);

      const orders = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT o."id"
        FROM "Order" o
        JOIN "OrderItem" i ON i."orderId" = o."id"
        WHERE o."userId" = ${customer.userId}
          AND o."status" = 'fulfilled'
          AND o."paymentStatus" = 'paid'
          AND i."productId" = ${product.id}
        ORDER BY o."createdAt" DESC
        LIMIT 1
      `;
      const order = orders[0];
      if (!order) {
        throw new ReviewRequestError(
          "A completed, paid order is required before reviewing this product.",
          403,
        );
      }

      const inserted = await tx.$queryRaw<Array<{ id: string }>>`
        INSERT INTO "ProductReview" (
          "id", "productId", "userId", "orderId", "rating", "body",
          "status", "isTest", "createdAt", "updatedAt"
        )
        VALUES (
          ${randomUUID()}, ${product.id}, ${customer.userId}, ${order.id},
          ${parsed.data.rating}, ${parsed.data.body}, 'pending', false, NOW(), NOW()
        )
        ON CONFLICT ("userId", "productId") DO UPDATE
          SET "orderId" = EXCLUDED."orderId",
              "rating" = EXCLUDED."rating",
              "body" = EXCLUDED."body",
              "status" = 'pending',
              "isTest" = false,
              "updatedAt" = NOW()
          WHERE "ProductReview"."status" = 'rejected'
        RETURNING "id"
      `;
      if (!inserted[0]) {
        throw new ReviewRequestError(
          "You have already submitted a review for this product.",
          409,
        );
      }
      return inserted[0];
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
