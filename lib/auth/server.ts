import "server-only";

import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { emailOTP } from "better-auth/plugins";
import { nextCookies } from "better-auth/next-js";
import { prisma } from "@/lib/prisma";
import { deliverVerificationOtp } from "@/lib/email-delivery";

let authInstance:
  | ReturnType<typeof betterAuth>
  | undefined;

export function getAuth() {
  const secret = process.env.BETTER_AUTH_SECRET;
  const baseURL = process.env.BETTER_AUTH_URL;
  if (!secret || secret.length < 32) {
    throw new Error("BETTER_AUTH_SECRET must be at least 32 characters.");
  }

  authInstance ??= betterAuth({
    appName: "Tulsimalas",
    baseURL,
    secret,
    database: prismaAdapter(prisma, { provider: "mysql" }),
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
    },
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: 300,
        allowedAttempts: 3,
        resendStrategy: "rotate",
        sendVerificationOnSignUp: true,
        overrideDefaultEmailVerification: true,
        sendVerificationOTP: async ({ email, otp }) => {
          await deliverVerificationOtp(email, otp);
        },
      }),
      nextCookies(),
    ],
  }) as unknown as ReturnType<typeof betterAuth>;
  return authInstance;
}