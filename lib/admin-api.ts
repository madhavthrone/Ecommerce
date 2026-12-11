import { NextResponse } from "next/server";
import { hasAuthEnvironment } from "@/lib/auth-env";
import { getAccountAccess } from "@/lib/account-access";
import {
  ADMIN_TWO_FACTOR_COOKIE,
  hasValidAdminTwoFactorCookie,
} from "@/lib/admin-two-factor";

export async function requireAdmin(
  headers: Headers,
  options: { allowBeforeTwoFactor?: boolean } = {},
) {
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

  if (!options.allowBeforeTwoFactor) {
    const cookieHeader = headers.get("cookie") ?? "";
    const cookie = cookieHeader
      .split(";")
      .map((entry) => entry.trim())
      .find((entry) => entry.startsWith(`${ADMIN_TWO_FACTOR_COOKIE}=`))
      ?.slice(ADMIN_TWO_FACTOR_COOKIE.length + 1);

    if (!hasValidAdminTwoFactorCookie(cookie, session.user.id)) {
      return NextResponse.json(
        { message: "Complete administrator verification to continue." },
        { status: 403 },
      );
    }
  }

  return { userId: session.user.id };
}

export function requireSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) {
    return NextResponse.json(
      { message: "A same-origin request is required." },
      { status: 403 },
    );
  }

  try {
    if (new URL(origin).origin === new URL(request.url).origin) {
      return null;
    }
  } catch {
    return NextResponse.json(
      { message: "A same-origin request is required." },
      { status: 403 },
    );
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
