import { NextResponse } from "next/server";
import { isAccountAvailable } from "@/lib/account-access";
import { hasAuthEnvironment } from "@/lib/auth-env";

export async function requireCustomer(headers: Headers) {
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
      { message: "Sign in before placing an order." },
      { status: 401 },
    );
  }
  if (!(await isAccountAvailable(session.user.id))) {
    return NextResponse.json(
      { message: "This account is unavailable." },
      { status: 403 },
    );
  }
  if (!session.user.emailVerified) {
    return NextResponse.json(
      { message: "Verify your email before placing an order." },
      { status: 403 },
    );
  }

  return {
    userId: session.user.id,
    email: session.user.email,
  };
}
