import { NextResponse } from "next/server";
import { hasAuthEnvironment } from "@/lib/auth-env";
import { getAuth } from "@/lib/auth/server";
import { toNextJsHandler } from "better-auth/next-js";
import {
  consumeRateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/rate-limit";

type RouteContext = { params: Promise<{ all: string[] }> };

const handlers = toNextJsHandler(async (request: Request) => {
  const auth = getAuth();
  if (!auth.handler) throw new Error("Better Auth handler is unavailable.");
  return auth.handler(request);
});

async function unavailable() {
  return NextResponse.json(
    { message: "Authentication is not configured on this server." },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}

export async function GET(request: Request, context: RouteContext) {
  void context;
  try {
    return hasAuthEnvironment()
      ? await handlers.GET(request)
      : await unavailable();
  } catch (error) {
    console.error("Auth GET error.", {
      reason: error instanceof Error ? error.name : "unknown",
    });
    return NextResponse.json(
      { message: "Authentication request failed. Please try again." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export async function POST(request: Request, context: RouteContext) {
  void context;
  const clientIp = getClientIp(request.headers);
  const rate = consumeRateLimit(`auth-post:${clientIp}`, 25, 60_000);
  if (!rate.allowed) {
    return rateLimitResponse(
      rate.retryAfterSeconds,
      "Too many authentication attempts. Please wait a minute and try again.",
    );
  }

  try {
    return hasAuthEnvironment()
      ? await handlers.POST(request)
      : await unavailable();
  } catch (error) {
    console.error("Auth POST error.", {
      reason: error instanceof Error ? error.name : "unknown",
    });
    return NextResponse.json(
      { message: "Authentication request failed. Please try again." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export async function PUT(request: Request, context: RouteContext) {
  void context;
  return hasAuthEnvironment() ? handlers.PUT(request) : unavailable();
}

export async function PATCH(request: Request, context: RouteContext) {
  void context;
  return hasAuthEnvironment() ? handlers.PATCH(request) : unavailable();
}

export async function DELETE(request: Request, context: RouteContext) {
  void context;
  return hasAuthEnvironment() ? handlers.DELETE(request) : unavailable();
}
