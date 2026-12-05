import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import {
  requireAdmin,
  requireSameOrigin,
} from "@/lib/admin-api";
import { recordAdminAudit } from "@/lib/audit-log";
import { homepageCarouselUpdateSchema } from "@/lib/homepage-content-schema";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";

export async function GET(request: Request) {
  const admin = await requireAdmin(request.headers);
  if (admin instanceof Response) return admin;

  const slides = await prisma.$queryRaw<
    Array<{
      id: string;
      imageUrl: string;
      altText: string;
      position: number;
      isActive: boolean;
    }>
  >`
    SELECT "id", "imageUrl", "altText", "position", "isActive"
    FROM "HomeCarouselSlide"
    ORDER BY "position" ASC, "createdAt" ASC
  `;
  return NextResponse.json(
    { slides },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function PATCH(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  const admin = await requireAdmin(request.headers);
  if (admin instanceof Response) return admin;

  const rate = consumeRateLimit(`admin-homepage:${admin.userId}`, 30, 60_000);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: "Invalid homepage content." },
      { status: 400 },
    );
  }
  const parsed = homepageCarouselUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        message: "Check the carousel images.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`DELETE FROM "HomeCarouselSlide"`;
      for (const [position, slide] of parsed.data.slides.entries()) {
        await tx.$executeRaw`
          INSERT INTO "HomeCarouselSlide" (
            "id", "imageUrl", "altText", "position", "isActive",
            "createdAt", "updatedAt"
          ) VALUES (
            ${randomUUID()}, ${slide.imageUrl}, ${slide.altText},
            ${position}, ${slide.isActive}, NOW(), NOW()
          )
        `;
      }
    });

    recordAdminAudit({
      adminUserId: admin.userId,
      action: "update_homepage_content",
      resourceType: "homepage_carousel",
      resourceId: "homepage",
      metadata: {
        carouselSlides: parsed.data.slides.length,
      },
    });

    return NextResponse.json({ saved: true });
  } catch (error) {
    console.error("Admin homepage content update error:", error);
    return NextResponse.json(
      { message: "Could not save homepage content." },
      { status: 500 },
    );
  }
}
