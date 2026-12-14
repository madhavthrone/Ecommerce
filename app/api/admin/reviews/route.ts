import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-api";
import { prisma } from "@/lib/prisma";

const statusSchema = z
  .enum(["pending", "approved", "rejected", "all"])
  .default("pending");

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
    const records = await prisma.productReview.findMany({
      where: parsedStatus.data === "all" ? {} : { status: parsedStatus.data },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        rating: true,
        body: true,
        status: true,
        isTest: true,
        createdAt: true,
        product: {
          select: {
            id: true,
            name: true,
            slug: true,
            sku: true,
            category: { select: { name: true } },
            images: {
              select: { url: true },
              orderBy: { position: "asc" },
              take: 1,
            },
          },
        },
        user: { select: { name: true, email: true } },
      },
    });
    const reviews = records.map((review) => ({
      id: review.id,
      productId: review.product.id,
      productName: review.product.name,
      productSlug: review.product.slug,
      productSku: review.product.sku,
      productCategoryName: review.product.category.name,
      productImageUrl: review.product.images[0]?.url ?? null,
      reviewerName: review.user.name,
      reviewerEmail: review.user.email,
      rating: review.rating,
      body: review.body,
      status: review.status,
      isTest: review.isTest,
      createdAt: review.createdAt,
    }));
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
