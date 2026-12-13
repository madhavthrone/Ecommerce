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

function getHandlers() {
  return hasAuthEnvironment() ? toNextJsHandler(getAuth()) : null;
}

async function unavailable() {
  return NextResponse.json(
    { message: "Authentication is not configured on this server." },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}

export async function GET(request: Request, context: RouteContext) {
  void context;
  try {
    const handlers = getHandlers();
    return handlers ? await handlers.GET(request) : await unavailable();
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
    const handlers = getHandlers();
    return handlers ? await handlers.POST(request) : await unavailable();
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
  const handlers = getHandlers();
  return handlers ? handlers.PUT(request) : unavailable();
}

export async function PATCH(request: Request, context: RouteContext) {
  void context;
  const handlers = getHandlers();
  return handlers ? handlers.PATCH(request) : unavailable();
}

export async function DELETE(request: Request, context: RouteContext) {
  void context;
  const handlers = getHandlers();
  return handlers ? handlers.DELETE(request) : unavailable();
}
