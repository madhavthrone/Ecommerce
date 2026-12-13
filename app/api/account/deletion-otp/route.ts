import { randomInt, randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { requireSameOrigin } from "@/lib/admin-api";
import { ensureNotLastActiveAdmin } from "@/lib/account-deletion";
import {
  accountDeletionOtpIdentifier,
  ACCOUNT_DELETION_OTP_LIFETIME_MS,
  hashAccountDeletionOtp,
} from "@/lib/account-deletion-otp";
import { getAccountAccess } from "@/lib/account-access";
import { hasAuthEnvironment } from "@/lib/auth-env";
import { deliverVerificationOtp } from "@/lib/email-delivery";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  if (!hasAuthEnvironment()) {
    return NextResponse.json(
      { message: "Authentication and database are not configured." },
      { status: 503 },
    );
  }

  const { auth } = await import("@/lib/auth");
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ message: "Sign in to continue." }, { status: 401 });
  }

  const account = await getAccountAccess(session.user.id);
  if (!account || account.isDisabled || account.isDeleted) {
    return NextResponse.json({ message: "This account is unavailable." }, { status: 403 });
  }

  const rate = consumeRateLimit(`account-delete-otp:${session.user.id}`, 3, 10 * 60_000);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds);

  const identifier = accountDeletionOtpIdentifier(session.user.id);
  const verificationId = randomUUID();
  const otp = String(randomInt(100_000, 1_000_000));
  try {
    await prisma.$transaction(async (tx) => {
      await ensureNotLastActiveAdmin(tx, session.user.id);
      await tx.verification.deleteMany({ where: { identifier } });
      await tx.verification.create({
        data: {
          id: verificationId,
          identifier,
          value: hashAccountDeletionOtp(session.user.id, otp),
          expiresAt: new Date(Date.now() + ACCOUNT_DELETION_OTP_LIFETIME_MS),
        },
      });
    }, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
    await deliverVerificationOtp(account.email, otp);

    return NextResponse.json({
      message: "A one-time code was sent to your account email. It expires in five minutes.",
    });
  } catch (error) {
    if (error instanceof Error && "status" in error && error.status === 409) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    await prisma.verification.deleteMany({ where: { id: verificationId } }).catch(() => null);
    console.error("Account deletion code delivery failed.", error);
    return NextResponse.json(
      { message: "Could not send a deletion code. Please try again." },
      { status: 503 },
    );
  }
}
