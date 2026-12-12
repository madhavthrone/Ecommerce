import { NextResponse } from "next/server";
import {
  categoryInputSchema,
  createSlug,
  formatZodFieldErrors,
} from "@/lib/admin-validation";
import {
  isUniqueConstraintError,
  requireAdmin,
  requireSameOrigin,
} from "@/lib/admin-api";
import { recordAdminAudit } from "@/lib/audit-log";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";

export async function GET(request: Request) {
  const admin = await requireAdmin(request.headers);
  if (admin instanceof Response) return admin;

  const categories = await prisma.category.findMany({
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      imageUrl: true,
      isActive: true,
      showOnHome: true,
      _count: { select: { products: true } },
    },
  });

  return NextResponse.json({ categories }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  const admin = await requireAdmin(request.headers);
  if (admin instanceof Response) return admin;

  const rate = consumeRateLimit(`admin-mutate:${admin.userId}`, 60, 60_000);
  if (!rate.allowed) {
    return rateLimitResponse(rate.retryAfterSeconds);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid JSON request body." }, { status: 400 });
  }

  const parsed = categoryInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        message: "Check the category name, description, and image.",
        fieldErrors: formatZodFieldErrors(parsed.error),
      },
      { status: 400 },
    );
  }

  const slug = createSlug(parsed.data.name);
  if (!slug) {
    return NextResponse.json(
      {
        message: "The category name must contain letters or numbers.",
        fieldErrors: { name: "The category name must contain letters or numbers." },
      },
      { status: 400 },
    );
  }

  try {
    const category = await prisma.category.create({
      data: { ...parsed.data, slug },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        imageUrl: true,
        isActive: true,
        showOnHome: true,
        _count: { select: { products: true } },
      },
    });

    recordAdminAudit({
      adminUserId: admin.userId,
      action: "create_category",
      resourceType: "category",
      resourceId: category.id,
      metadata: { slug: category.slug },
    });

    return NextResponse.json({ category }, { status: 201 });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return NextResponse.json(
        {
          message: "A category with this name already exists.",
          fieldErrors: { name: "A category with this name already exists." },
        },
        { status: 409 },
      );
    }
    console.error("Admin create category error:", error);
    return NextResponse.json(
      { message: "Could not create category right now." },
      { status: 500 },
    );
  }
}
