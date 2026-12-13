import { isAPIError } from "better-auth/api";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin, requireSameOrigin } from "@/lib/admin-api";
import { getAuth } from "@/lib/auth/server";
import { recordAdminAudit } from "@/lib/audit-log";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";

const idSchema = z.string().min(1).max(64);
const promoteSchema = z.object({ password: z.string().min(1).max(128) }).strict();

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  const admin = await requireAdmin(request.headers);
  if (admin instanceof Response) return admin;

  const rate = consumeRateLimit(
    `admin-user-promote:${admin.userId}`,
    5,
    5 * 60_000,
  );
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds);

  const { id } = await context.params;
  if (!idSchema.safeParse(id).success) {
    return NextResponse.json(
      { message: "Customer account not found." },
      { status: 404 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: "Enter your current password to continue." },
      { status: 400 },
    );
  }
  const parsed = promoteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: "Enter your current password to continue." },
      { status: 400 },
    );
  }

  try {
    const verification = await getAuth().api.verifyPassword({
      body: { password: parsed.data.password },
      headers: request.headers,
    });
    if (!verification.status) {
      return NextResponse.json(
        { message: "The current password could not be verified." },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );
    }
  } catch (error) {
    if (isAPIError(error)) {
      return NextResponse.json(
        { message: "The current password could not be verified." },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );
    }
    console.error("Admin promotion password verification failed.", {
      reason: error instanceof Error ? error.name : "unknown",
    });
    return NextResponse.json(
      { message: "Could not verify the administrator password right now." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const customer = await tx.user.findFirst({
        where: { id, role: "customer", isDeleted: false },
        select: { id: true, emailVerified: true, isDisabled: true },
      });
      if (!customer) return "not-found";
      if (!customer.emailVerified || customer.isDisabled) return "ineligible";

      const updated = await tx.user.updateMany({
        where: {
          id,
          role: "customer",
          emailVerified: true,
          isDisabled: false,
          isDeleted: false,
        },
        data: { role: "admin" },
      });
      return updated.count === 1 ? "promoted" : "changed";
    });

    if (result === "not-found") {
      return NextResponse.json(
        { message: "Customer account not found." },
        { status: 404 },
      );
    }
    if (result === "ineligible") {
      return NextResponse.json(
        {
          message:
            "Only active customers with verified email can be promoted.",
        },
        { status: 409 },
      );
    }
    if (result === "changed") {
      return NextResponse.json(
        { message: "This customer account changed. Refresh and try again." },
        { status: 409 },
      );
    }

    recordAdminAudit({
      adminUserId: admin.userId,
      action: "promote_customer_to_admin",
      resourceType: "user",
      resourceId: id,
      metadata: { role: "admin" },
    });
    return NextResponse.json(
      { message: "Customer promoted to administrator." },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Admin customer promotion error:", error);
    return NextResponse.json(
      { message: "Could not promote this customer account." },
      { status: 500 },
    );
  }
}
