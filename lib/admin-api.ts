import { NextResponse } from "next/server";
import { hasAuthEnvironment } from "@/lib/auth-env";
import { getAccountAccess } from "@/lib/account-access";
import { getSiteOrigin } from "@/lib/site-url";
import { isSameOriginRequest } from "@/lib/request-origin";
import {
  ADMIN_TWO_FACTOR_COOKIE,
  hasValidAdminTwoFactorCookie,
} from "@/lib/admin-two-factor";

export async function requireAdminIdentity(headers: Headers) {
  if (!hasAuthEnvironment()) {
    return NextResponse.json(
      { message: "Authentication and database are not configured." },
      { status: 503 },
    );
  }

  const { auth } = await import("@/lib/auth");
  const session = await auth.api.getSession({ headers });

  if (!session) {
    return NextResponse.json(
      { message: "Sign in with an administrator account." },
      { status: 401 },
    );
  }

  const account = await getAccountAccess(session.user.id);
  if (!account || account.isDisabled || account.isDeleted) {
    return NextResponse.json(
      { message: "This account is unavailable." },
      { status: 403 },
    );
  }

  if (account.role !== "admin") {
    return NextResponse.json(
      { message: "You do not have permission to manage the store." },
      { status: 403 },
    );
  }

  return {
    userId: session.user.id,
    sessionId: session.session.id,
  };
}

function getCookieValue(headers: Headers, name: string) {
  const cookieHeader = headers.get("cookie");
  if (!cookieHeader) return undefined;
  const prefix = `${name}=`;
  const entry = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix));
  return entry?.slice(prefix.length);
}

export async function requireAdmin(headers: Headers) {
  const admin = await requireAdminIdentity(headers);
  if (admin instanceof Response) return admin;

  if (
    !hasValidAdminTwoFactorCookie(
      getCookieValue(headers, ADMIN_TWO_FACTOR_COOKIE),
      admin.userId,
      admin.sessionId,
    )
  ) {
    return NextResponse.json(
      {
        message: "Complete email verification to access administrator tools.",
        code: "ADMIN_TWO_FACTOR_REQUIRED",
      },
      { status: 403 },
    );
  }

  return { userId: admin.userId };
}

export function requireSameOrigin(request: Request) {
  if (
    isSameOriginRequest(
      request.url,
      request.headers.get("origin"),
      getSiteOrigin(),
    )
  ) {
    return null;
  }

  return NextResponse.json(
    { message: "A same-origin request is required." },
    { status: 403 },
  );
}

export function isUniqueConstraintError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}
