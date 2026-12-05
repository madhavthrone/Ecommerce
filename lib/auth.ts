import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError } from "better-auth/api";
import { emailOTP } from "better-auth/plugins/email-otp";
import { z } from "zod";
import { getAuthEnvironment } from "@/lib/auth-env";
import { prisma } from "@/lib/prisma";
import { deliverVerificationOtp } from "@/lib/email-delivery";

const registrationSchema = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.email(),
});

const environment = getAuthEnvironment();

export const auth = betterAuth({
  appName: "Morrow",
  baseURL: environment.BETTER_AUTH_URL,
  secret: environment.BETTER_AUTH_SECRET,
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    requireEmailVerification: false,
  },
  emailVerification: {
    sendOnSignUp: false,
    autoSignInAfterVerification: true,
  },
  plugins: [
    emailOTP({
      sendVerificationOTP: async ({ email, otp }) =>
        deliverVerificationOtp(email, otp),
      otpLength: 6,
      expiresIn: 300,
      storeOTP: "hashed",
      overrideDefaultEmailVerification: true,
    }),
  ],
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "customer",
        input: false,
      },
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          const result = registrationSchema.safeParse({
            name: user.name,
            email: user.email,
          });

          if (!result.success) {
            throw new APIError("BAD_REQUEST", {
              message: "Enter a valid name and email address.",
            });
          }

          return {
            data: {
              ...user,
              name: result.data.name,
              email: result.data.email.trim().toLowerCase(),
              role: "customer",
            },
          };
        },
      },
    },
    session: {
      create: {
        before: async (session) => {
          const users = await prisma.$queryRaw<
            Array<{ isDisabled: boolean; isDeleted: boolean }>
          >`
            SELECT "isDisabled", "isDeleted"
            FROM "user"
            WHERE "id" = ${session.userId}
            LIMIT 1
          `;
          const user = users[0];
          if (!user || user.isDisabled || user.isDeleted) {
            throw new APIError("FORBIDDEN", {
              message: "This account is unavailable. Contact the store administrator.",
            });
          }
        },
      },
    },
  },
});
