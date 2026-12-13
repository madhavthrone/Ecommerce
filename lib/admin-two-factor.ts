import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

export const ADMIN_TWO_FACTOR_COOKIE = "admin_2fa";
export const ADMIN_TWO_FACTOR_COOKIE_MAX_AGE_SECONDS =
  10 * 365 * 24 * 60 * 60;
export const ADMIN_TWO_FACTOR_OTP_LIFETIME_MS = 5 * 60 * 1000;

export function adminTwoFactorIdentifier(userId: string, sessionId: string) {
  const sessionKey = createHmac("sha256", getAdminTwoFactorSecret())
    .update(JSON.stringify([userId, sessionId]))
    .digest("hex");
  return `admin-two-factor-${sessionKey}`;
}

function getAdminTwoFactorSecret() {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("Admin two-factor security is not configured.");
  }
  return secret;
}

export function hashAdminTwoFactorOtp(
  userId: string,
  sessionId: string,
  otp: string,
) {
  return createHmac("sha256", getAdminTwoFactorSecret())
    .update(JSON.stringify([userId, sessionId, otp]))
    .digest("hex");
}

export function verifyAdminTwoFactorOtp(
  userId: string,
  sessionId: string,
  otp: string,
  storedHash: string,
) {
  const candidate = Buffer.from(
    hashAdminTwoFactorOtp(userId, sessionId, otp),
  );
  const stored = Buffer.from(storedHash);
  return candidate.length === stored.length && timingSafeEqual(candidate, stored);
}

export function createAdminTwoFactorCookie(userId: string, sessionId: string) {
  const payload = Buffer.from(
    JSON.stringify({
      userId,
      sessionId,
      expiresAt:
        Date.now() + ADMIN_TWO_FACTOR_COOKIE_MAX_AGE_SECONDS * 1000,
    }),
  ).toString("base64url");
  const signature = createHmac("sha256", getAdminTwoFactorSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${signature}`;
}

export function hasValidAdminTwoFactorCookie(
  cookie: string | undefined,
  userId: string,
  sessionId: string,
) {
  if (!cookie) return false;
  const separator = cookie.lastIndexOf(".");
  if (separator < 1) return false;

  const payloadToken = cookie.slice(0, separator);
  const signature = cookie.slice(separator + 1);
  const expectedSignature = createHmac("sha256", getAdminTwoFactorSecret())
    .update(payloadToken)
    .digest();
  const candidateSignature = Buffer.from(signature, "base64url");
  if (
    candidateSignature.length !== expectedSignature.length ||
    !timingSafeEqual(candidateSignature, expectedSignature)
  ) {
    return false;
  }

  let payload: unknown;
  try {
    payload = JSON.parse(
      Buffer.from(payloadToken, "base64url").toString("utf8"),
    );
  } catch {
    return false;
  }

  if (typeof payload !== "object" || payload === null) return false;
  const claims = payload as Record<string, unknown>;
  return (
    claims.userId === userId &&
    claims.sessionId === sessionId &&
    typeof claims.expiresAt === "number" &&
    Number.isFinite(claims.expiresAt) &&
    claims.expiresAt > Date.now()
  );
}
