import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin, requireSameOrigin } from "@/lib/admin-api";
import { recordAdminAudit } from "@/lib/audit-log";
import { reviewModerationSchema } from "@/lib/review-validation";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";

type RouteContext = {
  params: Promise<Record<string, string>>;
};

const idSchema = z.string().min(1).max(64);

export async function PATCH(
  request: Request,
  context: RouteContext,
) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  const admin = await requireAdmin(request.headers);
  if (admin instanceof Response) return admin;
  const rate = consumeRateLimit(`admin-review:${admin.userId}`, 60, 60_000);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds);

  const { id } = await context.params;
  if (!idSchema.safeParse(id).success) {
    return NextResponse.json({ message: "Review not found." }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid review update." }, { status: 400 });
  }
  const parsed = reviewModerationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: "Choose a valid moderation action." },
      { status: 400 },
    );
  }

  try {
    const current = await prisma.productReview.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!current) {
      return NextResponse.json({ message: "Review not found." }, { status: 404 });
    }
    const review = await prisma.productReview.update({
      where: { id },
      data: {
        ...(parsed.data.status ? { status: parsed.data.status } : {}),
        ...(parsed.data.isTest !== undefined
          ? { isTest: parsed.data.isTest }
          : {}),
      },
      select: { id: true, status: true, isTest: true },
    });

    recordAdminAudit({
      adminUserId: admin.userId,
      action: "moderate_product_review",
      resourceType: "product_review",
      resourceId: review.id,
      metadata: { status: review.status, isTest: review.isTest },
    });
    return NextResponse.json({ review });
  } catch (error) {
    console.error("Admin review update error:", error);
    return NextResponse.json(
      { message: "Could not update this review right now." },
      { status: 500 },
    );
  }
}
