import type { Metadata } from "next";
import { headers } from "next/headers";
import { connection } from "next/server";
import { AccountPage } from "@/components/store/account-pages";
import { hasAuthEnvironment } from "@/lib/auth-env";
import { isAccountAvailable } from "@/lib/account-access";

export const metadata: Metadata = {
  title: "Your profile",
  description: "Your Morrow customer account.",
};

export const instant = false;

export default async function ProfileRoute() {
  await connection();

  if (!hasAuthEnvironment()) {
    return <AccountPage authConfigured={false} user={null} />;
  }

  const { auth } = await import("@/lib/auth");
  const session = await auth.api.getSession({ headers: await headers() });

  const user =
    session && (await isAccountAvailable(session.user.id))
      ? session.user
      : null;
  return (
    <AccountPage
      authConfigured
      user={user ? { ...user, role: user.role ?? "customer" } : null}
    />
  );
}
