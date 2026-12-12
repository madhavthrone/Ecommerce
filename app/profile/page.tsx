import type { Metadata } from "next";
import { headers } from "next/headers";
import { connection } from "next/server";
import { AccountPage } from "@/components/store/account-pages";
import { hasAuthEnvironment } from "@/lib/auth-env";
import { isAccountAvailable } from "@/lib/account-access";

export const metadata: Metadata = {
  title: "Your profile",
  description: "Your Tulsimalas customer account.",
};

export const instant = false;

export default async function ProfileRoute() {
  await connection();

  if (!hasAuthEnvironment()) {
    return <AccountPage authConfigured={false} user={null} />;
  }

  const { auth } = await import("@/lib/auth");
  const session = await auth.api.getSession({ headers: await headers() });

  const sessionUser =
    session && (await isAccountAvailable(session.user.id))
      ? session.user
      : null;
  const createdAtValue =
    sessionUser && "createdAt" in sessionUser
      ? sessionUser.createdAt
      : undefined;
  const createdAt =
    createdAtValue instanceof Date
      ? createdAtValue.toISOString()
      : typeof createdAtValue === "string" &&
          !Number.isNaN(Date.parse(createdAtValue))
        ? new Date(createdAtValue).toISOString()
        : undefined;

  return (
    <AccountPage
      authConfigured
      user={
        sessionUser
          ? {
              name: sessionUser.name,
              email: sessionUser.email,
              emailVerified: sessionUser.emailVerified,
              role: sessionUser.role ?? "customer",
              ...(createdAt ? { createdAt } : {}),
            }
          : null
      }
    />
  );
}
