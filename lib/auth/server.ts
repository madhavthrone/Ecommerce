import "server-only";

import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { emailOTP } from "better-auth/plugins";
import { nextCookies } from "better-auth/next-js";
import { prisma } from "@/lib/prisma";
import { deliverVerificationOtp } from "@/lib/email-delivery";
import { deliverPasswordReset } from "@/lib/auth/reset-email";

let authInstance:
  | ReturnType<typeof betterAuth>
  | undefined;

export function getAuth() {
  const secret = process.env.BETTER_AUTH_SECRET;
  const baseURL = process.env.BETTER_AUTH_URL;
  const trustedProxies = process.env.BETTER_AUTH_TRUSTED_PROXIES?.split(",")
    .map((proxy) => proxy.trim())
    .filter(Boolean);
  if (!secret || secret.length < 32) {
    throw new Error("BETTER_AUTH_SECRET must be at least 32 characters.");
  }

  authInstance ??= betterAuth({
    appName: "Tulsimalas",
    baseURL,
    basePath: "/api/auth",
    secret,
    database: prismaAdapter(prisma, { provider: "mysql" }),
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      resetPasswordTokenExpiresIn: 60 * 60,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => {
        await deliverPasswordReset(user.email, url);
      },
    },
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: 300,
        allowedAttempts: 3,
        resendStrategy: "rotate",
        sendVerificationOnSignUp: false,
        overrideDefaultEmailVerification: true,
        sendVerificationOTP: async ({ email, otp }) => {
          await deliverVerificationOtp(email, otp);
        },
      }),
      nextCookies(),
    ],
    databaseHooks: {
      session: {
        create: {
          before: async (session) => {
            const user = await prisma.user.findUnique({
              where: { id: session.userId },
              select: { isDisabled: true, isDeleted: true },
            });
            if (!user || user.isDisabled || user.isDeleted) return false;
          },
        },
      },
    },
    trustedOrigins: baseURL ? [baseURL] : undefined,
    advanced: {
      useSecureCookies: process.env.NODE_ENV === "production",
      ...(trustedProxies?.length
        ? { ipAddress: { trustedProxies } }
        : {}),
    },
  }) as unknown as ReturnType<typeof betterAuth>;
  return authInstance;
}