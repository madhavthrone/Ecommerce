import { NextResponse } from "next/server";
import { z } from "zod";
import { searchSite } from "@/lib/site-search";
import {
  consumeRateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/rate-limit";

const querySchema = z.object({
  q: z.string().trim().min(2).max(100),
});

export async function GET(request: Request) {
  const rate = consumeRateLimit(
    `search-suggestions:${getClientIp(request.headers)}`,
    60,
    60_000,
  );
  if (!rate.allowed) {
    return rateLimitResponse(rate.retryAfterSeconds);
  }

  const parsed = querySchema.safeParse({
    q: new URL(request.url).searchParams.get("q") ?? "",
  });

  if (!parsed.success) {
    return NextResponse.json(
      { message: "Search with at least two characters." },
      { status: 400 },
    );
  }

  try {
    const results = await searchSite(parsed.data.q, {
      productLimit: 6,
      imageLimit: 1,
      categoryLimit: 4,
      pageLimit: 4,
    });

    return NextResponse.json(
      results,
      {
        headers: {
          "Cache-Control": "public, max-age=0, s-maxage=30, stale-while-revalidate=60",
        },
      },
    );
  } catch (error) {
    console.error("Search suggestions error:", error);
    return NextResponse.json(
      { message: "Search suggestions are temporarily unavailable." },
      { status: 500 },
    );
  }
}
