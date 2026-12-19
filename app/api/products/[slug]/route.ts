import { NextResponse } from "next/server";
import { hasDatabaseEnvironment } from "@/lib/auth-env";
import { prisma } from "@/lib/prisma";

type RouteContext = {
  params: Promise<Record<string, string>>;
};

export async function GET(
  _request: Request,
  context: RouteContext,
) {
  if (!hasDatabaseEnvironment()) {
    return NextResponse.json(
      { message: "The product database is not configured." },
      { status: 503 },
    );
  }

  const { slug } = await context.params;
  try {
    const product = await prisma.product.findFirst({
      where: {
        slug,
        isActive: true,
        productCategories: { some: { category: { isActive: true } } },
      },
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
          select: { url: true, altText: true },
        },
      },
    });

    if (!product) {
      return NextResponse.json({ message: "Product not found." }, { status: 404 });
    }

    return NextResponse.json(
      { product },
      {
        headers: {
          "Cache-Control": "public, max-age=0, s-maxage=30, stale-while-revalidate=60",
        },
      },
    );
  } catch (error) {
    console.error("Product detail error:", error);
    return NextResponse.json(
      { message: "Could not load product details right now." },
      { status: 500 },
    );
  }
}
