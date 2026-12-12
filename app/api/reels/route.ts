import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const reels = await prisma.reel.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: { id: true, shortcode: true, url: true, title: true, caption: true, sortOrder: true },
    });
    return NextResponse.json({ reels }, { headers: { "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=60" } });
  } catch {
    return NextResponse.json({ message: "Reels are temporarily unavailable." }, { status: 503 });
  }
}
