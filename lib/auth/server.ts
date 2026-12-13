import "server-only";

import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { emailOTP } from "better-auth/plugins";
import { prisma } from "@/lib/prisma";
import { deliverVerificationOtp } from "@/lib/email-delivery";
import { deliverPasswordReset } from "@/lib/auth/reset-email";

export function getAuth() {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("BETTER_AUTH_SECRET must contain at least 32 characters.");
  }
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required for Better Auth.");
  }

  return betterAuth({
    appName: "Tulsimalas",
    baseURL: process.env.BETTER_AUTH_URL,
    basePath: "/api/auth",
    secret,
    user: {
      additionalFields: {
        role: {
          type: "string",
          required: true,
          input: false,
          returned: true,
          defaultValue: "customer",
        },
        isDisabled: {
          type: "boolean",
          required: true,
          input: false,
          returned: true,
          defaultValue: false,
        },
        isDeleted: {
          type: "boolean",
          required: true,
          input: false,
          returned: true,
          defaultValue: false,
        },
      },
    },
    database: prismaAdapter(prisma, {
      provider: "mysql",
      transaction: true,
    }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: false,
      requireEmailVerification: false,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      revokeSessionsOnPasswordReset: true,
      resetPasswordTokenExpiresIn: 60 * 60,
      sendResetPassword: async ({ user, url }) => {
        await deliverPasswordReset(user.email, url);
      },
    },
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: 5 * 60,
        allowedAttempts: 3,
        storeOTP: "hashed",
        sendVerificationOnSignUp: true,
        overrideDefaultEmailVerification: true,
        sendVerificationOTP: async ({ email, otp, type }) => {
          if (type === "forget-password") return;
          await deliverVerificationOtp(email, otp);
        },
      }),
    ],
    databaseHooks: {
      user: {
        create: {
          before: async () => ({
            data: {
              role: "customer",
              isDisabled: false,
              isDeleted: false,
            },
          }),
        },
      },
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
    trustedOrigins: process.env.BETTER_AUTH_URL
      ? [process.env.BETTER_AUTH_URL]
      : undefined,
    advanced: {
      useSecureCookies: process.env.NODE_ENV === "production",
    },
  });
}