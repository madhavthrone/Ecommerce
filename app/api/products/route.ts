import { NextResponse } from "next/server";
import { z } from "zod";
import { hasDatabaseEnvironment } from "@/lib/auth-env";
import {
  buildSearchTokens,
  matchesSearchTokens,
  parseStoredProductTags,
  toStoreProduct,
} from "@/lib/catalog";
import { matchesPriceIntent, parseSearchIntent } from "@/lib/search-intent";
import { prisma } from "@/lib/prisma";
import { getStoreSettings } from "@/lib/store-settings";
import {
  consumeRateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/rate-limit";

const querySchema = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.string().trim().max(100).optional(),
  sort: z
    .enum(["featured", "price-low", "price-high", "newest", "name"])
    .default("featured"),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(24),
});

export async function GET(request: Request) {
  const rate = consumeRateLimit(`public-products:${getClientIp(request.headers)}`, 90, 60_000);
  if (!rate.allowed) {
    return rateLimitResponse(rate.retryAfterSeconds);
  }

  if (!hasDatabaseEnvironment()) {
    return NextResponse.json(
      { message: "The product database is not configured." },
      { status: 503 },
    );
  }

  const search = new URL(request.url).searchParams;
  const parsed = querySchema.safeParse({
    q: search.get("q") ?? undefined,
    category: search.get("category") ?? undefined,
    sort: search.get("sort") ?? undefined,
    page: search.get("page") ?? undefined,
    limit: search.get("limit") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { message: "Invalid product search parameters." },
      { status: 400 },
    );
  }

  const { q, category, sort, page, limit } = parsed.data;
  const settings = await getStoreSettings();
  const intent = parseSearchIntent(q);
  const tokens = buildSearchTokens(q);
  const where = {
    isActive: true,
    ...(settings.showOutOfStockProducts ? {} : { stock: { gt: 0 } }),
    ...(category
      ? { productCategories: { some: { category: { isActive: true, slug: category } } } }
      : { productCategories: { some: { category: { isActive: true } } } }),
    ...(intent.minPricePaise === undefined && intent.maxPricePaise === undefined
      ? {}
      : {
          pricePaise: {
            ...(intent.minPricePaise === undefined
              ? {}
              : { gte: intent.minPricePaise }),
            ...(intent.maxPricePaise === undefined
              ? {}
              : { lte: intent.maxPricePaise }),
          },
        }),
  };

  const orderBy =
    sort === "price-low"
      ? [{ pricePaise: "asc" as const }, { createdAt: "desc" as const }]
      : sort === "price-high"
        ? [{ pricePaise: "desc" as const }, { createdAt: "desc" as const }]
        : sort === "name"
          ? [{ name: "asc" as const }]
          : sort === "newest"
            ? [{ createdAt: "desc" as const }]
            : [{ featured: "desc" as const }, { createdAt: "desc" as const }];

  try {
    const [records] = await prisma.$transaction([
      prisma.product.findMany({
        where,
        orderBy,
        select: {
          id: true,
          name: true,
          slug: true,
          sku: true,
          description: true,
          tags: true,
          pricePaise: true,
          compareAtPricePaise: true,
          stock: true,
          featured: true,
          category: { select: { name: true, slug: true } },
          images: {
            orderBy: { position: "asc" },
            take: 4,
            select: { url: true, altText: true },
          },
        },
      }),
    ]);
    const normalizedRecords = records.map((record) => ({
      ...record,
      tags: parseStoredProductTags(record.tags),
    }));
    const products = normalizedRecords
      .filter((product) => matchesSearchTokens(product, tokens))
      .filter((product) => matchesPriceIntent(product.pricePaise, intent))
      .slice((page - 1) * limit, page * limit);
    const total = normalizedRecords.filter((product) =>
      matchesSearchTokens(product, tokens) &&
        matchesPriceIntent(product.pricePaise, intent),
    ).length;

    return NextResponse.json(
      {
        products: products.map((product) => toStoreProduct(product, settings.lowStockThreshold)),
        pagination: { page, limit, total, pageCount: Math.ceil(total / limit) },
      },
      {
        headers: {
          "Cache-Control": "public, max-age=0, s-maxage=30, stale-while-revalidate=60",
        },
      },
    );
  } catch (error) {
    console.error("Product list error:", error);
    return NextResponse.json(
      { message: "Could not load products right now." },
      { status: 500 },
    );
  }
}
