import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-api";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";

const querySchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z
    .enum(["10", "25", "50", "100"])
    .default("25")
    .transform(Number),
  q: z.string().trim().max(80).default(""),
});

export async function GET(request: Request) {
  const admin = await requireAdmin(request.headers);
  if (admin instanceof Response) return admin;

  const rate = consumeRateLimit(`admin-users:${admin.userId}`, 120, 60_000);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds);

  const url = new URL(request.url);
  const parsed = querySchema.safeParse({
    page: url.searchParams.get("page") ?? "1",
    pageSize: url.searchParams.get("pageSize") ?? "25",
    q: url.searchParams.get("q") ?? "",
  });
  if (!parsed.success) {
    return NextResponse.json(
      { message: "Choose a valid page and search query." },
      { status: 400 },
    );
  }

  try {
    const pageSize = parsed.data.pageSize;
    const search = `%${parsed.data.q}%`;
    const counts = await prisma.$queryRaw<Array<{ total: number }>>`
      SELECT COUNT(*)::int AS "total"
      FROM "user"
      WHERE "role" = 'customer'
        AND "isDeleted" = false
        AND (
          ${parsed.data.q} = ''
          OR "name" ILIKE ${search}
          OR "email" ILIKE ${search}
        )
    `;
    const total = counts[0]?.total ?? 0;
    const pageCount = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(parsed.data.page, pageCount);
    const users = await prisma.$queryRaw<
      Array<{
        id: string;
        name: string;
        email: string;
        emailVerified: boolean;
        isDisabled: boolean;
        createdAt: Date;
        orderCount: number;
      }>
    >`
      SELECT u."id", u."name", u."email", u."emailVerified", u."isDisabled",
        u."createdAt", COUNT(o."id")::int AS "orderCount"
      FROM "user" u
      LEFT JOIN "Order" o ON o."userId" = u."id"
      WHERE u."role" = 'customer'
        AND u."isDeleted" = false
        AND (
          ${parsed.data.q} = ''
          OR u."name" ILIKE ${search}
          OR u."email" ILIKE ${search}
        )
      GROUP BY u."id"
      ORDER BY u."createdAt" DESC, u."id" ASC
      LIMIT ${pageSize}
      OFFSET ${(page - 1) * pageSize}
    `;

    return NextResponse.json(
      { users, page, pageSize, pageCount, total },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Admin customer list error:", error);
    return NextResponse.json(
      { message: "Could not load customer accounts right now." },
      { status: 500 },
    );
  }
}
