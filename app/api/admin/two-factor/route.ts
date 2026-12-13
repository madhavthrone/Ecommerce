import { randomInt } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  requireAdminIdentity,
  requireSameOrigin,
} from "@/lib/admin-api";
import {
  ADMIN_TWO_FACTOR_COOKIE,
  ADMIN_TWO_FACTOR_COOKIE_MAX_AGE_SECONDS,
  ADMIN_TWO_FACTOR_OTP_LIFETIME_MS,
  adminTwoFactorIdentifier,
  createAdminTwoFactorCookie,
  hashAdminTwoFactorOtp,
  verifyAdminTwoFactorOtp,
} from "@/lib/admin-two-factor";
import { recordAdminAudit } from "@/lib/audit-log";
import { deliverVerificationOtp } from "@/lib/email-delivery";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  const admin = await requireAdminIdentity(request.headers);
  if (admin instanceof Response) return admin;

  const rate = consumeRateLimit(`admin-2fa-send:${admin.userId}`, 3, 10 * 60_000);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds);

  const account = await prisma.user.findUnique({
    where: { id: admin.userId },
    select: { email: true, emailVerified: true },
  });
  if (!account?.emailVerified) {
    return NextResponse.json(
      { message: "Verify this administrator email before continuing." },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const parsed = z.object({ action: z.literal("send").or(z.literal("verify")) }).safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid security request." }, { status: 400 });
  }

  if (parsed.data.action === "send") {
    const otp = String(randomInt(100_000, 1_000_000));
    const identifier = adminTwoFactorIdentifier(
      admin.userId,
      admin.sessionId,
    );

    await prisma.$transaction([
      prisma.verification.deleteMany({ where: { identifier } }),
      prisma.verification.create({
        data: {
          id: crypto.randomUUID(),
          identifier,
          value: hashAdminTwoFactorOtp(admin.userId, admin.sessionId, otp),
          expiresAt: new Date(Date.now() + ADMIN_TWO_FACTOR_OTP_LIFETIME_MS),
        },
      }),
    ]);

    await deliverVerificationOtp(account.email, otp, "admin-two-factor");
    recordAdminAudit({
      adminUserId: admin.userId,
      action: "admin_2fa_challenge_sent",
      resourceType: "user",
      resourceId: admin.userId,
    });

    return NextResponse.json({ sent: true });
  }

  return NextResponse.json({ message: "Provide a verification code." }, { status: 400 });
}

export async function PATCH(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  const admin = await requireAdminIdentity(request.headers);
  if (admin instanceof Response) return admin;

  const rate = consumeRateLimit(`admin-2fa-verify:${admin.userId}`, 8, 10 * 60_000);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid security request." }, { status: 400 });
  }

  const parsed = z.object({ otp: z.string().regex(/^\d{6}$/) }).safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Enter the six-digit code." }, { status: 400 });
  }

  const identifier = adminTwoFactorIdentifier(admin.userId, admin.sessionId);
  const challenge = await prisma.verification.findFirst({
    where: { identifier, expiresAt: { gt: new Date() } },
  });

  if (
    !challenge ||
    !verifyAdminTwoFactorOtp(
      admin.userId,
      admin.sessionId,
      parsed.data.otp,
      challenge.value,
    )
  ) {
    return NextResponse.json(
      { message: "The code is invalid or has expired. Send a new code." },
      { status: 400 },
    );
  }

  await prisma.verification.delete({ where: { id: challenge.id } });
  recordAdminAudit({
    adminUserId: admin.userId,
    action: "admin_2fa_verified",
    resourceType: "user",
    resourceId: admin.userId,
  });

  const response = NextResponse.json({ verified: true });
  response.cookies.set({
    name: ADMIN_TWO_FACTOR_COOKIE,
    value: createAdminTwoFactorCookie(admin.userId, admin.sessionId),
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ADMIN_TWO_FACTOR_COOKIE_MAX_AGE_SECONDS,
  });
  return response;
}
