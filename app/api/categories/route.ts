import { NextResponse } from "next/server";
import { hasDatabaseEnvironment } from "@/lib/auth-env";
import { prisma } from "@/lib/prisma";

export async function GET() {
  if (!hasDatabaseEnvironment()) {
    return NextResponse.json(
      { message: "The product database is not configured." },
      { status: 503 },
    );
  }

  try {
    const categories = await prisma.category.findMany({
      where: {
        isActive: true,
      },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        imageUrl: true,
        _count: { select: { products: { where: { isActive: true } } } },
      },
    });

    return NextResponse.json(
      {
        categories,
      },
      {
        headers: {
          "Cache-Control": "public, max-age=0, s-maxage=30, stale-while-revalidate=60",
        },
      },
    );
  } catch (error) {
    console.error("Categories fetch error:", error);
    return NextResponse.json(
      { message: "Could not load categories right now." },
      { status: 500 },
    );
  }
}
