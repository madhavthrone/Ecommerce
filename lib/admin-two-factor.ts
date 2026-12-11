import "server-only";

import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const ADMIN_TWO_FACTOR_COOKIE = "admin_2fa";
export const ADMIN_TWO_FACTOR_LIFETIME_MS = 15 * 60 * 1000;
export const ADMIN_TWO_FACTOR_OTP_LIFETIME_MS = 5 * 60 * 1000;

export function adminTwoFactorIdentifier(userId: string) {
  return `admin-two-factor-${userId}`;
}

export function hashAdminTwoFactorOtp(userId: string, otp: string) {
  return createHash("sha256").update(`${userId}:${otp}`).digest("hex");
}

export function verifyAdminTwoFactorOtp(
  userId: string,
  otp: string,
  storedHash: string,
) {
  const candidate = Buffer.from(hashAdminTwoFactorOtp(userId, otp));
  const stored = Buffer.from(storedHash);
  return candidate.length === stored.length && timingSafeEqual(candidate, stored);
}

function getCookieSecret() {
  const secret =
    process.env.NEON_AUTH_COOKIE_SECRET ??
    process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("Admin two-factor security is not configured.");
  }
  return secret;
}

export function createAdminTwoFactorCookie(userId: string) {
  const expiresAt = Date.now() + ADMIN_TWO_FACTOR_LIFETIME_MS;
  const payload = `${userId}:${expiresAt}`;
  const signature = createHmac("sha256", getCookieSecret())
    .update(payload)
    .digest("hex");
  return `${Buffer.from(payload).toString("base64url")}.${signature}`;
}

export function hasValidAdminTwoFactorCookie(cookie: string | undefined, userId: string) {
  if (!cookie) return false;
  const separator = cookie.lastIndexOf(".");
  if (separator < 1) return false;

  const payloadToken = cookie.slice(0, separator);
  const signature = cookie.slice(separator + 1);

  try {
    const payload = Buffer.from(payloadToken, "base64url").toString("utf8");
    const expectedSignature = createHmac("sha256", getCookieSecret())
      .update(payload)
      .digest("hex");
    const candidate = Buffer.from(signature);
    const expected = Buffer.from(expectedSignature);
    if (candidate.length !== expected.length || !timingSafeEqual(candidate, expected)) {
      return false;
    }

    const separatorIndex = payload.lastIndexOf(":");
    if (separatorIndex < 1) return false;
    const cookieUserId = payload.slice(0, separatorIndex);
    const expiresAt = Number(payload.slice(separatorIndex + 1));
    return cookieUserId === userId && Number.isFinite(expiresAt) && expiresAt > Date.now();
  } catch {
    return false;
  }
}
