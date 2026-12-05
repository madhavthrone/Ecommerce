import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin, requireSameOrigin } from "@/lib/admin-api";
import { recordAdminAudit } from "@/lib/audit-log";
import { getStoreSettings } from "@/lib/store-settings";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";

const settingsSchema = z
  .object({
    codEnabled: z.boolean().optional(),
    returnWindowDays: z.number().int().min(1).max(30).optional(),
  })
  .strict()
  .refine((value) => value.codEnabled !== undefined || value.returnWindowDays !== undefined);

export async function GET(request: Request) {
  const admin = await requireAdmin(request.headers);
  if (admin instanceof Response) return admin;

  const settings = await getStoreSettings();
  return NextResponse.json(
    { settings },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function PATCH(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  const admin = await requireAdmin(request.headers);
  if (admin instanceof Response) return admin;

  const rate = consumeRateLimit(`admin-settings:${admin.userId}`, 30, 60_000);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid settings update." }, { status: 400 });
  }
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Choose a valid store setting." }, { status: 400 });
  }

  const { codEnabled, returnWindowDays } = parsed.data;
  if (codEnabled !== undefined) {
    await prisma.$executeRaw`
      INSERT INTO "StoreSetting" ("key", "value", "updatedAt")
      VALUES ('codEnabled', to_jsonb(${codEnabled}::boolean), NOW())
      ON CONFLICT ("key") DO UPDATE
      SET "value" = EXCLUDED."value", "updatedAt" = NOW()
    `;
  }
  if (returnWindowDays !== undefined) {
    await prisma.$executeRaw`
      INSERT INTO "StoreSetting" ("key", "value", "updatedAt")
      VALUES ('returnWindowDays', to_jsonb(${returnWindowDays}::integer), NOW())
      ON CONFLICT ("key") DO UPDATE
      SET "value" = EXCLUDED."value", "updatedAt" = NOW()
    `;
  }
  recordAdminAudit({
    adminUserId: admin.userId,
    action: "update_store_setting",
    resourceType: "store_setting",
    resourceId: Object.keys(parsed.data).join(","),
    metadata: parsed.data,
  });

  return NextResponse.json({ settings: await getStoreSettings() });
}
