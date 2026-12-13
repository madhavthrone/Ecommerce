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
    const where = {
      role: "customer",
      isDeleted: false,
      ...(parsed.data.q
        ? {
            OR: [
              { name: { contains: parsed.data.q } },
              { email: { contains: parsed.data.q } },
            ],
          }
        : {}),
    };
    const total = await prisma.user.count({ where });
    const pageCount = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(parsed.data.page, pageCount);
    const records = await prisma.user.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        name: true,
        email: true,
        emailVerified: true,
        isDisabled: true,
        createdAt: true,
        _count: { select: { orders: true } },
      },
    });
    const users = records.map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      emailVerified: user.emailVerified,
      isDisabled: user.isDisabled,
      createdAt: user.createdAt,
      orderCount: user._count.orders,
    }));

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
