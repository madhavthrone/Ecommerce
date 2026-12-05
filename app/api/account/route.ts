import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSameOrigin } from "@/lib/admin-api";
import {
  AccountDeletionError,
  deleteOrAnonymizeAccount,
} from "@/lib/account-deletion";
import { isAccountAvailable } from "@/lib/account-access";
import { hasAuthEnvironment } from "@/lib/auth-env";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";

const deleteSchema = z.object({ confirmation: z.literal("DELETE") }).strict();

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

  const rate = consumeRateLimit(`account-delete:${session.user.id}`, 3, 60_000);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: "Type DELETE to confirm account removal." },
      { status: 400 },
    );
  }
  if (!deleteSchema.safeParse(body).success) {
    return NextResponse.json(
      { message: "Type DELETE to confirm account removal." },
      { status: 400 },
    );
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      if (session.user.role === "admin") {
        const activeAdmins = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT "id"
          FROM "user"
          WHERE "role" = 'admin'
            AND "isDisabled" = false
            AND "isDeleted" = false
          FOR UPDATE
        `;
        if (activeAdmins.length <= 1) {
          throw new AccountDeletionError(
            "The last administrator cannot delete this account. Promote another administrator first.",
            409,
          );
        }
      }

      return deleteOrAnonymizeAccount(tx, session.user.id);
    });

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
