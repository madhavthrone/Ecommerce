import { NextResponse } from "next/server";
import { requireAdmin, requireSameOrigin } from "@/lib/admin-api";
import { recordAdminAudit } from "@/lib/audit-log";
import { hasResendDeliveryConfiguration } from "@/lib/email-delivery";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { z } from "zod";

const idSchema = z.string().min(1).max(64);

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  const admin = await requireAdmin(request.headers);
  if (admin instanceof Response) return admin;

  const { id } = await context.params;
  if (!idSchema.safeParse(id).success) {
    return NextResponse.json({ message: "Customer account not found." }, { status: 404 });
  }
  const rate = consumeRateLimit(
    `admin-user-verification:${admin.userId}:${id}`,
    3,
    60_000,
  );
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds);

  const users = await prisma.$queryRaw<
    Array<{ email: string; emailVerified: boolean; isDisabled: boolean }>
  >`
    SELECT "email", "emailVerified", "isDisabled"
    FROM "user"
    WHERE "id" = ${id} AND "role" = 'customer' AND "isDeleted" = false
    LIMIT 1
  `;
  const user = users[0];
  if (!user) {
    return NextResponse.json({ message: "Customer account not found." }, { status: 404 });
  }
  if (user.emailVerified) {
    return NextResponse.json(
      { message: "This customer's email is already verified." },
      { status: 409 },
    );
  }
  if (user.isDisabled) {
    return NextResponse.json(
      { message: "Enable this account before sending a verification code." },
      { status: 409 },
    );
  }

  try {
    const { auth } = await import("@/lib/auth");
    const result = await auth.api.sendVerificationOTP({
      body: { email: user.email, type: "email-verification" },
      headers: request.headers,
    });
    if (!result.success) throw new Error("OTP delivery was not confirmed.");

    recordAdminAudit({
      adminUserId: admin.userId,
      action: "send_customer_verification_otp",
      resourceType: "user",
      resourceId: id,
    });
    return NextResponse.json({
      sent: true,
      delivery:
        process.env.NODE_ENV !== "production" &&
        !hasResendDeliveryConfiguration()
          ? "local-capture"
          : "email",
    });
  } catch (error) {
    console.error("Admin verification OTP delivery failed.", {
      reason: error instanceof Error ? error.name : "unknown",
    });
    return NextResponse.json(
      {
        message:
          "Could not send the verification code. Check email delivery settings and try again.",
      },
      { status: 502 },
    );
  }
}
