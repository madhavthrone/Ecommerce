import { NextResponse } from "next/server";
import { hasAuthEnvironment } from "@/lib/auth-env";
import {
  consumeRateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/rate-limit";

async function getHandlers() {
  if (!hasAuthEnvironment()) {
    return null;
  }

  const [{ toNextJsHandler }, { auth }] = await Promise.all([
    import("better-auth/next-js"),
    import("@/lib/auth"),
  ]);
  return toNextJsHandler(auth);
}

async function unavailable() {
  return NextResponse.json(
    { message: "Authentication is not configured on this server." },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}

export async function GET(request: Request) {
  try {
    const handlers = await getHandlers();
    return handlers ? await handlers.GET(request) : await unavailable();
  } catch (error) {
    console.error("Auth GET error:", error);
    return NextResponse.json(
      { message: "Authentication request failed. Please try again." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export async function POST(request: Request) {
  const clientIp = getClientIp(request.headers);
  const rate = consumeRateLimit(`auth-post:${clientIp}`, 25, 60_000);
  if (!rate.allowed) {
    return rateLimitResponse(
      rate.retryAfterSeconds,
      "Too many authentication attempts. Please wait a minute and try again.",
    );
  }

  try {
    const handlers = await getHandlers();
    return handlers ? await handlers.POST(request) : await unavailable();
  } catch (error) {
    console.error("Auth POST error:", error);
    return NextResponse.json(
      { message: "Authentication request failed. Please try again." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
