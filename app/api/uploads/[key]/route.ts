import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-api";
import { getUpload } from "@/lib/hostinger-storage";
import { prisma } from "@/lib/prisma";

const imageKeyPattern = /^[a-f0-9-]{36}\.(jpg|png|webp)$/i;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ key: string }> },
) {
  const { key } = await params;
  if (!imageKeyPattern.test(key)) {
    return NextResponse.json({ message: "Image not found." }, { status: 404 });
  }

  const imageUrls = [`/api/uploads/${key}`, `/api/upload/${key}`];
  const [publishedProductImage, activeCategoryImage, activeSlide, orderImage] =
    await Promise.all([
      prisma.productImage.findFirst({
        where: { url: { in: imageUrls }, product: { isActive: true } },
        select: { id: true },
      }),
      prisma.category.findFirst({
        where: { imageUrl: { in: imageUrls }, isActive: true },
        select: { id: true },
      }),
      prisma.homeCarouselSlide.findFirst({
        where: { imageUrl: { in: imageUrls }, isActive: true },
        select: { id: true },
      }),
      prisma.orderItem.findFirst({
        where: { imageUrl: { in: imageUrls } },
        select: { id: true },
      }),
    ]);
  const publiclyReferenced = Boolean(
    publishedProductImage || activeCategoryImage || activeSlide || orderImage,
  );

  if (!publiclyReferenced) {
    const admin = await requireAdmin(request.headers);
    if (admin instanceof Response) return admin;
  }

  try {
    const object = await getUpload(key);
    if (!object.Body) {
      return NextResponse.json({ message: "Image not found." }, { status: 404 });
    }

    return new Response(object.Body, {
      headers: {
        "Content-Type": object.ContentType ?? "application/octet-stream",
        "Cache-Control": publiclyReferenced
          ? "public, max-age=86400, immutable"
          : "private, no-store",
        "X-Content-Type-Options": "nosniff",
        ...(object.ContentLength === undefined
          ? {}
          : { "Content-Length": String(object.ContentLength) }),
      },
    });
  } catch {
    return NextResponse.json(
      { message: "Image storage is unavailable." },
      { status: 503 },
    );
  }
}
