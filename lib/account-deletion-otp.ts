import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { getAuthEnvironment } from "@/lib/auth-env";

export const ACCOUNT_DELETION_OTP_LIFETIME_MS = 5 * 60_000;

export function accountDeletionOtpIdentifier(userId: string) {
  return `account-deletion-otp-${userId}`;
}

export function hashAccountDeletionOtp(userId: string, otp: string) {
  return createHmac("sha256", getAuthEnvironment().BETTER_AUTH_SECRET)
    .update(`${userId}:${otp}`)
    .digest("hex");
}

export function verifyAccountDeletionOtp(
  userId: string,
  otp: string,
  storedHash: string,
) {
  const expected = Buffer.from(hashAccountDeletionOtp(userId, otp), "hex");
  const actual = Buffer.from(storedHash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
