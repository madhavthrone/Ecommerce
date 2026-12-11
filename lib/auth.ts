import "server-only";

import { getNeonAuth } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";

async function getApplicationSession() {
  const { data: session } = await getNeonAuth().getSession();
  if (!session?.user) return null;

  const managedUser = session.user;
  const email = managedUser.email.trim().toLowerCase();
  let appUser = await prisma.user.findUnique({
    where: { id: managedUser.id },
  });

  if (appUser && appUser.email.toLowerCase() !== email) appUser = null;

  if (!appUser) {
    const matchingEmail = await prisma.user.findUnique({ where: { email } });
    if (matchingEmail) {
      if (!managedUser.emailVerified) return null;
      appUser = matchingEmail;
    } else {
      try {
        appUser = await prisma.user.create({
          data: {
            id: managedUser.id,
            name: managedUser.name,
            email,
            emailVerified: managedUser.emailVerified,
            image: managedUser.image ?? null,
            role: "customer",
          },
        });
      } catch {
        const concurrentUser = await prisma.user.findUnique({ where: { email } });
        if (!managedUser.emailVerified || !concurrentUser) throw new Error("Could not map the authenticated account.");
        appUser = concurrentUser;
      }
    }
  }

  if (!appUser || appUser.isDisabled || appUser.isDeleted) return null;

  if (appUser.emailVerified !== managedUser.emailVerified) {
    appUser = await prisma.user.update({
      where: { id: appUser.id },
      data: { emailVerified: managedUser.emailVerified },
    });
  }

  return {
    ...session,
    user: {
      ...managedUser,
      id: appUser.id,
      name: appUser.name,
      email: appUser.email,
      emailVerified: managedUser.emailVerified,
      role: appUser.role,
      createdAt: appUser.createdAt,
    },
  };
}

export const auth = {
  api: {
    getSession: async (options: { headers: Headers }) => {
      void options;
      return getApplicationSession();
    },
    sendVerificationOTP: async ({
      body,
    }: {
      body: { email: string; type: "email-verification" };
      headers: Headers;
    }) => {
      const managedAuth = getNeonAuth() as unknown as {
        emailOtp: {
          sendVerificationOtp(input: {
            email: string;
            type: "email-verification";
          }): Promise<{ error?: unknown }>;
        };
      };
      const result: { error?: unknown } = await managedAuth.emailOtp.sendVerificationOtp(body);
      return { success: typeof result.error === "undefined" };
    },
  },
};
