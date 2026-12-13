import "server-only";

import { getAuth } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";

export const auth = {
  api: {
    getSession: async (options: { headers: Headers }) => {
      const auth = getAuth();
      const result = await auth.api.getSession({ headers: options.headers });
      if (!result?.user) return null;

      const appUser = await prisma.user.findUnique({
        where: { id: result.user.id },
      });
      if (!appUser || appUser.isDisabled || appUser.isDeleted) return null;

      const emailVerified =
        result.user.emailVerified === true || appUser.emailVerified;
      if (emailVerified !== appUser.emailVerified) {
        await prisma.user.update({
          where: { id: appUser.id },
          data: { emailVerified },
        });
      }

      return {
        ...result,
        user: {
          ...result.user,
          id: appUser.id,
          name: appUser.name,
          email: appUser.email,
          emailVerified,
          role: appUser.role,
          createdAt: appUser.createdAt,
        },
      };
    },
    sendVerificationOTP: async ({
      body,
      headers,
    }: {
      body: { email: string; type: "email-verification" };
      headers: Headers;
    }) => {
      try {
        const auth = getAuth();
        await auth.api.sendVerificationOTP({
          body,
          headers,
        });
        return { success: true };
      } catch {
        return { success: false };
      }
    },
  },
};
