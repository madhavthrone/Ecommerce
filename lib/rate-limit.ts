import { NextResponse } from "next/server";

type RateLimitWindow = { count: number; resetAt: number };

const windows = new Map<string, RateLimitWindow>();

export function getClientIp(headers: Headers): string {
  const forwardedFor = headers.get("x-forwarded-for");
  if (forwardedFor) {
    const first = forwardedFor.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);
  return "unknown";
}

export function consumeRateLimit(
  key: string,
  limit: number,
  windowMs: number,
) {
  const now = Date.now();
  let current = windows.get(key);
  if (!current || current.resetAt <= now) {
    current = { count: 0, resetAt: now + windowMs };
    windows.set(key, current);
  }
  current.count += 1;

  if (windows.size > 10_000) {
    for (const [entryKey, window] of windows) {
      if (window.resetAt <= now) windows.delete(entryKey);
    }
  }

  return {
    allowed: current.count <= limit,
    retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
  };
}

export function rateLimitResponse(
  retryAfterSeconds: number,
  message = "Too many requests. Please wait a moment and try again.",
) {
  return NextResponse.json(
    { message },
    {
      status: 429,
      headers: {
        "Retry-After": String(retryAfterSeconds),
        "Cache-Control": "no-store",
      },
    },
  );
}
