import { NextResponse } from "next/server";
import {
  isUniqueConstraintError,
  requireAdmin,
  requireSameOrigin,
} from "@/lib/admin-api";
import {
  createSlug,
  findUnapprovedProductImageIndexes,
  formatZodFieldErrors,
  productInputSchema,
} from "@/lib/admin-validation";
import { recordAdminAudit } from "@/lib/audit-log";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";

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

const productSelection = {
  id: true,
  name: true,
  slug: true,
  sku: true,
  description: true,
  tags: true,
  pricePaise: true,
  compareAtPricePaise: true,
  stock: true,
  isActive: true,
  featured: true,
  categoryId: true,
  category: { select: { name: true } },
  images: {
    orderBy: { position: "asc" as const },
    select: { id: true, url: true, altText: true },
  },
  createdAt: true,
};

export async function GET(request: Request) {
  const admin = await requireAdmin(request.headers);
  if (admin instanceof Response) return admin;

  const products = await prisma.product.findMany({
    orderBy: { createdAt: "desc" },
    select: productSelection,
  });

  return NextResponse.json({ products }, { headers: { "Cache-Control": "no-store" } });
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

  const parsed = productInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        message: "Check the product details, price, stock, and category.",
        fieldErrors: formatZodFieldErrors(parsed.error),
      },
      { status: 400 },
    );
  }

  const copySource = parsed.data.copySourceProductId
    ? await prisma.product.findUnique({
        where: { id: parsed.data.copySourceProductId },
        select: { images: { select: { url: true } } },
      })
    : null;
  if (parsed.data.copySourceProductId && !copySource) {
    return NextResponse.json(
      {
        message:
          "The copied source listing is no longer available. Reload and copy it again.",
        fieldErrors: {
          images: "The copied source listing is no longer available.",
        },
      },
      { status: 400 },
    );
  }

  const invalidImageIndexes = findUnapprovedProductImageIndexes(
    parsed.data.images,
    copySource?.images.map((image) => image.url),
  );
  if (invalidImageIndexes.length) {
    return NextResponse.json(
      {
        message: "Upload a new image or use an image from the copied listing.",
        fieldErrors: Object.fromEntries(
          invalidImageIndexes.map((index) => [
            `images.${index}.url`,
            "This image must be uploaded or belong to the copied listing.",
          ]),
        ),
      },
      { status: 400 },
    );
  }

  const baseSlug = createSlug(parsed.data.name);
  if (!baseSlug) {
    return NextResponse.json(
      {
        message: "The product name must contain letters or numbers.",
        fieldErrors: { name: "The product name must contain letters or numbers." },
      },
      { status: 400 },
    );
  }
  if (reservedProductSlugs.has(baseSlug)) {
    return NextResponse.json(
      {
        message: "That product name conflicts with a reserved storefront page.",
        fieldErrors: { name: "Choose a name that does not conflict with a storefront route." },
      },
      { status: 409 },
    );
  }

  let slug = baseSlug;
  for (let suffix = 1; await prisma.product.findUnique({
    where: { slug },
    select: { id: true },
  }); suffix += 1) {
    slug = `${baseSlug}-${suffix}`;
  }

  const sku = parsed.data.sku.toUpperCase();
  const existingSku = await prisma.product.findFirst({
    where: { sku: { equals: sku, mode: "insensitive" } },
    select: { id: true },
  });
  if (existingSku) {
    return NextResponse.json(
      {
        message: "This SKU is already assigned to another product.",
        fieldErrors: { sku: "This SKU is already assigned to another product." },
      },
      { status: 409 },
    );
  }

  const category = await prisma.category.findFirst({
    where: { id: parsed.data.categoryId, isActive: true },
    select: { id: true },
  });
  if (!category) {
    return NextResponse.json(
      {
        message: "Choose an active category.",
        fieldErrors: { categoryId: "Choose an active category." },
      },
      { status: 400 },
    );
  }

  try {
    const product = await prisma.product.create({
      data: {
        name: parsed.data.name,
        slug,
        sku,
        description: parsed.data.description,
        tags: parsed.data.tags,
        pricePaise: parsed.data.pricePaise,
        compareAtPricePaise: parsed.data.compareAtPricePaise ?? null,
        stock: parsed.data.stock,
        categoryId: parsed.data.categoryId,
        featured: parsed.data.featured,
        isActive: parsed.data.isActive,
        images: {
          create: parsed.data.images.map((image, position) => ({
            ...image,
            position,
          })),
        },
      },
      select: productSelection,
    });

    recordAdminAudit({
      adminUserId: admin.userId,
      action: "create_product",
      resourceType: "product",
      resourceId: product.id,
      metadata: {
        sku: product.sku,
        pricePaise: product.pricePaise,
        stock: product.stock,
        isActive: product.isActive,
      },
    });

    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return NextResponse.json(
        {
          message: "That product URL or SKU is already in use.",
          fieldErrors: {
            sku: "This SKU is already assigned to another product. Choose a different SKU.",
          },
        },
        { status: 409 },
      );
    }
    console.error("Admin create product error:", error);
    return NextResponse.json(
      { message: "Could not create product right now." },
      { status: 500 },
    );
  }
}
