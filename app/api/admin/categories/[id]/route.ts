import { NextResponse } from "next/server";
import {
  categoryUpdateSchema,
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

export async function PATCH(
  request: Request,
  context: RouteContext<"/api/admin/categories/[id]">,
) {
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
  const parsed = categoryUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        message: "Check the category name, description, and image.",
        fieldErrors: formatZodFieldErrors(parsed.error),
      },
      { status: 400 },
    );
  }
  const { id } = await context.params;
  const slug = parsed.data.name ? createSlug(parsed.data.name) : undefined;
  if (parsed.data.name && !slug) {
    return NextResponse.json(
      {
        message: "The category name must contain letters or numbers.",
        fieldErrors: { name: "The category name must contain letters or numbers." },
      },
      { status: 400 },
    );
  }

  try {
    const category = await prisma.category.update({
      where: { id },
      data: { ...parsed.data, ...(slug ? { slug } : {}) },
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
      action: "update_category",
      resourceType: "category",
      resourceId: category.id,
      metadata: { isActive: category.isActive, slug: category.slug },
    });

    return NextResponse.json({ category });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return NextResponse.json(
        { message: "A category with this name already exists." },
        { status: 409 },
      );
    }
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2025"
    ) {
      return NextResponse.json({ message: "Category not found." }, { status: 404 });
    }
    console.error("Admin update category error:", error);
    return NextResponse.json(
      { message: "Could not update category right now." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: Request,
  context: RouteContext<"/api/admin/categories/[id]">,
) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const admin = await requireAdmin(request.headers);
  if (admin instanceof Response) return admin;

  const rate = consumeRateLimit(`admin-mutate:${admin.userId}`, 60, 60_000);
  if (!rate.allowed) {
    return rateLimitResponse(rate.retryAfterSeconds);
  }

  const { id } = await context.params;
  try {
    await prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "Category" WHERE "id" = ${id} FOR UPDATE
      `;
      if (!locked.length) throw new Error("CATEGORY_NOT_FOUND");
      const productCount = await tx.product.count({ where: { categoryId: id } });
      if (productCount > 0) throw new Error("CATEGORY_HAS_PRODUCTS");
      await tx.category.delete({ where: { id } });
    });

    recordAdminAudit({
      adminUserId: admin.userId,
      action: "delete_category",
      resourceType: "category",
      resourceId: id,
    });

    return NextResponse.json({ deleted: true });
  } catch (error) {
    if (error instanceof Error && error.message === "CATEGORY_NOT_FOUND") {
      return NextResponse.json({ message: "Category not found." }, { status: 404 });
    }
    if (error instanceof Error && error.message === "CATEGORY_HAS_PRODUCTS") {
      return NextResponse.json(
        {
          message:
            "Move or delete its products before deleting this category. You can archive it instead.",
        },
        { status: 409 },
      );
    }
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2003"
    ) {
      return NextResponse.json(
        { message: "This category is in use. Archive it instead." },
        { status: 409 },
      );
    }
    console.error("Admin delete category error:", error);
    return NextResponse.json(
      { message: "Could not delete category right now." },
      { status: 500 },
    );
  }
}
