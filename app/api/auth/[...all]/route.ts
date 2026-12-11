import { NextResponse } from "next/server";
import { hasAuthEnvironment } from "@/lib/auth-env";
import { getNeonAuth } from "@/lib/auth/server";
import {
  consumeRateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/rate-limit";

function getHandlers() {
  if (!hasAuthEnvironment()) {
    return null;
  }
  return getNeonAuth().handler();
}

type RouteContext = { params: Promise<{ all: string[] }> };

function neonRouteContext(context: RouteContext) {
  return {
    params: context.params.then(({ all }) => ({ path: all })),
  };
}

async function unavailable() {
  return NextResponse.json(
    { message: "Authentication is not configured on this server." },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const handlers = await getHandlers();
    return handlers
      ? await handlers.GET(request, neonRouteContext(context))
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
    return handlers
      ? await handlers.POST(request, neonRouteContext(context))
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
  const handlers = getHandlers();
  return handlers ? handlers.PUT(request, neonRouteContext(context)) : unavailable();
}

export async function PATCH(request: Request, context: RouteContext) {
  const handlers = getHandlers();
  return handlers ? handlers.PATCH(request, neonRouteContext(context)) : unavailable();
}

export async function DELETE(request: Request, context: RouteContext) {
  const handlers = getHandlers();
  return handlers ? handlers.DELETE(request, neonRouteContext(context)) : unavailable();
}
