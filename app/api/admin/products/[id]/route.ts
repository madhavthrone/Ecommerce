import { NextResponse } from "next/server";
import {
  findUnapprovedProductImageIndexes,
  formatZodFieldErrors,
  productUpdateSchema,
} from "@/lib/admin-validation";
import {
  isUniqueConstraintError,
  requireAdmin,
  requireSameOrigin,
} from "@/lib/admin-api";
import { recordAdminAudit } from "@/lib/audit-log";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";

type RouteContext = {
  params: Promise<Record<string, string>>;
};

const reservedProductSlugs = new Set([
  "admin",
  "api",
  "cart",
  "category",
  "checkout",
  "orders",
  "products",
  "profile",
  "robots.txt",
  "search",
  "sign-in",
  "sign-up",
  "sitemap.xml",
  "wishlist",
]);

export async function PATCH(
  request: Request,
  context: RouteContext,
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

  const parsed = productUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        message: "Check the product fields and try again.",
        fieldErrors: formatZodFieldErrors(parsed.error),
      },
      { status: 400 },
    );
  }

  const { id } = await context.params;
  const rawSlug = parsed.data.slug;
  if (rawSlug && reservedProductSlugs.has(rawSlug)) {
    return NextResponse.json(
      {
        message: "That permalink conflicts with a reserved page.",
        fieldErrors: { slug: "Choose a permalink that does not conflict with a reserved page." },
      },
      { status: 409 },
    );
  }
  if (rawSlug) {
    const conflictingIdentifier = await prisma.product.findFirst({
      where: {
        id: { not: id },
        OR: [{ slug: rawSlug }, { sku: { equals: rawSlug } }],
      },
      select: { id: true },
    });
    if (conflictingIdentifier) {
      return NextResponse.json(
        {
          message: "This permalink is already in use.",
          fieldErrors: { slug: "This permalink conflicts with another product identifier." },
        },
        { status: 409 },
      );
    }
  }

  const {
    images,
    slug,
    sku: rawSku,
    categoryId: _categoryId,
    categoryIds: _categoryIds,
    ...fields
  } = parsed.data;
  const sku = rawSku?.toUpperCase();
  if (sku) {
    const conflictingPermalink = await prisma.product.findFirst({
      where: { id: { not: id }, slug: sku.toLowerCase() },
      select: { id: true },
    });
    if (conflictingPermalink) {
      return NextResponse.json(
        {
          message: "This SKU conflicts with another product's permalink.",
          fieldErrors: { sku: "This SKU is used by another product permalink." },
        },
        { status: 409 },
      );
    }
  }

  const current = await prisma.product.findUnique({
    where: { id },
    select: {
      name: true,
      slug: true,
      sku: true,
      categoryId: true,
      pricePaise: true,
      compareAtPricePaise: true,
      stock: true,
      isActive: true,
      images: { select: { id: true, url: true } },
    },
  });
  if (!current) {
    return NextResponse.json({ message: "Product not found." }, { status: 404 });
  }
  const data = {
    ...fields,
    ...(slug && slug !== current.slug ? { slug } : {}),
    ...(sku && sku !== current.sku ? { sku } : {}),
  };
  if (images && images.length === 0) {
    return NextResponse.json(
      { message: "Keep at least one product image." },
      { status: 400 },
    );
  }
  if (images) {
    const invalidImageIndexes = findUnapprovedProductImageIndexes(
      images,
      current.images.map((image) => image.url),
    );
    if (invalidImageIndexes.length) {
      return NextResponse.json(
        {
          message: "Upload a new image or keep an image already on this product.",
          fieldErrors: Object.fromEntries(
            invalidImageIndexes.map((index) => [
              `images.${index}.url`,
              "This image must be uploaded or already belong to this product.",
            ]),
          ),
        },
        { status: 400 },
      );
    }
  }

  const nextPricePaise = parsed.data.pricePaise ?? current.pricePaise;
  const nextCompareAtPricePaise =
    parsed.data.compareAtPricePaise !== undefined
      ? parsed.data.compareAtPricePaise
      : current.compareAtPricePaise;
  if (
    nextCompareAtPricePaise !== null &&
    nextCompareAtPricePaise < nextPricePaise
  ) {
    return NextResponse.json(
      {
        message: "MRP must be greater than or equal to the selling price.",
        fieldErrors: {
          compareAtPricePaise:
            "MRP must be greater than or equal to the selling price.",
        },
      },
      { status: 400 },
    );
  }

  const nextCategoryIds = parsed.data.categoryIds?.length
    ? Array.from(new Set(parsed.data.categoryIds))
    : parsed.data.categoryId
      ? [parsed.data.categoryId]
      : undefined;
  const nextCategoryId = nextCategoryIds?.[0] ?? current.categoryId;
  const remainsActive = parsed.data.isActive ?? current.isActive;
  if (remainsActive && nextCategoryIds) {
    const categories = await prisma.category.findMany({
      where: { id: { in: nextCategoryIds }, isActive: true },
      select: { id: true },
    });
    if (categories.length !== nextCategoryIds.length) {
      return NextResponse.json(
        {
          message: "Choose an active category.",
          fieldErrors: { categoryIds: "Choose only active categories." },
        },
        { status: 400 },
      );
    }
  }

  try {
    const product = await prisma.product.update({
      where: { id },
      data: {
        ...data,
        ...(nextCategoryIds
          ? {
              categoryId: nextCategoryId,
              productCategories: {
                deleteMany: {},
                create: nextCategoryIds.map((categoryId) => ({ categoryId })),
              },
            }
          : {}),
        ...(images
          ? {
              images: {
                deleteMany: {},
                create: images.map((image, position) => ({
                  ...image,
                  position,
                })),
              },
            }
          : {}),
      },
      select: {
        id: true,
        name: true,
        slug: true,
        tags: true,
        isActive: true,
        stock: true,
        pricePaise: true,
        gstRatePercent: true,
        categoryId: true,
        category: { select: { name: true } },
      },
    });

    recordAdminAudit({
      adminUserId: admin.userId,
      action: "update_product",
      resourceType: "product",
      resourceId: product.id,
      metadata: {
        previousPricePaise: current.pricePaise,
        pricePaise: product.pricePaise,
        gstRatePercent: product.gstRatePercent,
        previousStock: current.stock,
        stock: product.stock,
        isActive: product.isActive,
      },
    });

    return NextResponse.json({ product });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      const uniqueTarget =
        typeof error === "object" && error !== null && "meta" in error
          ? JSON.stringify(error.meta).toLowerCase()
          : "";
      const fieldErrors = uniqueTarget.includes("sku")
        ? { sku: "This SKU is already assigned to another product." }
        : uniqueTarget.includes("slug")
          ? { slug: "This permalink is already assigned to another product." }
          : undefined;
      return NextResponse.json(
        {
          message: fieldErrors
            ? "Resolve the highlighted duplicate before saving."
            : "A product with this permalink or SKU already exists.",
          ...(fieldErrors ? { fieldErrors } : {}),
        },
        { status: 409 },
      );
    }
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2025"
    ) {
      return NextResponse.json({ message: "Product not found." }, { status: 404 });
    }
    console.error("Admin update product error:", error);
    return NextResponse.json(
      { message: "Could not update product right now." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: Request,
  context: RouteContext,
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
      const product = await tx.product.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!product) {
        throw new Error("PRODUCT_NOT_FOUND");
      }
      const orderItemCount = await tx.orderItem.count({
        where: { productId: id },
      });
      if (orderItemCount > 0) {
        throw new Error("PRODUCT_HAS_ORDER_HISTORY");
      }
      await tx.product.delete({ where: { id } });
    });

    recordAdminAudit({
      adminUserId: admin.userId,
      action: "delete_product",
      resourceType: "product",
      resourceId: id,
    });

    return NextResponse.json({ deleted: true });
  } catch (error) {
    if (error instanceof Error && error.message === "PRODUCT_NOT_FOUND") {
      return NextResponse.json({ message: "Product not found." }, { status: 404 });
    }
    if (error instanceof Error && error.message === "PRODUCT_HAS_ORDER_HISTORY") {
      return NextResponse.json(
        { message: "This product has order history. Archive it instead of deleting it." },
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
        { message: "This product is in use and cannot be deleted. Archive it instead." },
        { status: 409 },
      );
    }
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2025"
    ) {
      return NextResponse.json({ message: "Product not found." }, { status: 404 });
    }
    console.error("Admin delete product error:", error);
    return NextResponse.json(
      { message: "Could not delete product right now." },
      { status: 500 },
    );
  }
}
