import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { requireSameOrigin } from "@/lib/admin-api";
import {
  AccountDeletionError,
  deleteOrAnonymizeAccount,
  ensureNotLastActiveAdmin,
} from "@/lib/account-deletion";
import {
  accountDeletionOtpIdentifier,
  verifyAccountDeletionOtp,
} from "@/lib/account-deletion-otp";
import { isAccountAvailable } from "@/lib/account-access";
import { hasAuthEnvironment } from "@/lib/auth-env";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";

const deleteSchema = z.object({
  confirmation: z.literal("DELETE"),
  otp: z.string().regex(/^\d{6}$/),
}).strict();

export async function DELETE(request: Request) {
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
    return NextResponse.json(
      { message: "Sign in before deleting your account." },
      { status: 401 },
    );
  }
  if (!(await isAccountAvailable(session.user.id))) {
    return NextResponse.json(
      { message: "This account is unavailable." },
      { status: 403 },
    );
  }

  const rate = consumeRateLimit(`account-delete:${session.user.id}`, 5, 15 * 60_000);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: "Enter DELETE and the six-digit email code to confirm account removal." },
      { status: 400 },
    );
  }
  const parsed = deleteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: "Enter DELETE and the six-digit email code to confirm account removal." },
      { status: 400 },
    );
  }

  try {
    const deletion = await prisma.$transaction(async (tx) => {
      await ensureNotLastActiveAdmin(tx, session.user.id);
      const identifier = accountDeletionOtpIdentifier(session.user.id);
      const code = await tx.verification.findFirst({
        where: {
          identifier,
          expiresAt: { gt: new Date() },
        },
        orderBy: { createdAt: "desc" },
        select: { id: true, value: true },
      });
      if (!code) {
        await tx.verification.deleteMany({ where: { identifier } });
        return { error: "Request a fresh email code before deleting your account." };
      }
      if (!verifyAccountDeletionOtp(session.user.id, parsed.data.otp, code.value)) {
        await tx.verification.delete({ where: { id: code.id } });
        return { error: "That code is invalid or expired. Request a new one." };
      }

      await tx.verification.delete({ where: { id: code.id } });
      return { result: await deleteOrAnonymizeAccount(tx, session.user.id) };
    }, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });

    if ("error" in deletion) {
      return NextResponse.json({ message: deletion.error }, { status: 400 });
    }
    const result = deletion.result;

    return NextResponse.json({
      result: result.mode,
      message:
        result.mode === "anonymized"
          ? "Your account was removed and order records were retained with personal details anonymized."
          : "Your account and associated profile data were permanently deleted.",
    });
  } catch (error) {
    if (error instanceof AccountDeletionError) {
      return NextResponse.json(
        { message: error.message },
        { status: error.status },
      );
    }
    console.error("Customer account deletion error:", error);
    return NextResponse.json(
      { message: "Could not delete your account right now." },
      { status: 500 },
    );
  }
}
