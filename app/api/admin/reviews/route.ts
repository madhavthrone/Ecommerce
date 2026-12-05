import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-api";
import { prisma } from "@/lib/prisma";

const statusSchema = z.enum(["pending", "approved", "rejected"]).default("pending");

export async function GET(request: Request) {
  const admin = await requireAdmin(request.headers);
  if (admin instanceof Response) return admin;

  const parsedStatus = statusSchema.safeParse(
    new URL(request.url).searchParams.get("status") ?? "pending",
  );
  if (!parsedStatus.success) {
    return NextResponse.json({ message: "Choose a valid review status." }, { status: 400 });
  }

  try {
    const reviews = await prisma.$queryRaw<
      Array<{
        id: string;
        productName: string;
        productSlug: string;
        reviewerName: string;
        reviewerEmail: string;
        rating: number;
        body: string;
        status: string;
        isTest: boolean;
        createdAt: Date;
      }>
    >`
      SELECT r."id", p."name" AS "productName", p."slug" AS "productSlug",
        u."name" AS "reviewerName", u."email" AS "reviewerEmail",
        r."rating", r."body", r."status", r."isTest", r."createdAt"
      FROM "ProductReview" r
      JOIN "Product" p ON p."id" = r."productId"
      JOIN "user" u ON u."id" = r."userId"
      WHERE r."status" = ${parsedStatus.data}
      ORDER BY r."createdAt" DESC
      LIMIT 100
    `;
    return NextResponse.json(
      { reviews },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Admin reviews fetch error:", error);
    return NextResponse.json(
      { message: "Could not load reviews right now." },
      { status: 500 },
    );
  }
}
