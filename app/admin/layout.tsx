import Link from "next/link";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { AdminFrame } from "@/components/admin/admin-frame";
import { AdminTwoFactorGate } from "@/components/admin/admin-two-factor-gate";
import { getAccountAccess } from "@/lib/account-access";
import {
  ADMIN_TWO_FACTOR_COOKIE,
  hasValidAdminTwoFactorCookie,
} from "@/lib/admin-two-factor";
import { hasAuthEnvironment } from "@/lib/auth-env";

export const instant = false;

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  await connection();

  if (!hasAuthEnvironment()) {
    return (
      <main className="page-shell py-12 md:py-20">
        <section className="admin-notice">
          <p className="section-kicker">Store management</p>
          <h1 className="mt-4 text-4xl font-medium tracking-[-0.06em]">
            Local setup required
          </h1>
          <p className="mt-4 text-sm leading-7 text-store-muted">
            Configure the local MySQL connection and authentication values
            from <code>.env.example</code>, then apply the database migration.
            Admin access is checked on the server and is not granted by signup.
          </p>
          <Link className="account-primary-link mt-6" href="/sign-in">
            Sign in
          </Link>
        </section>
      </main>
    );
  }

  const requestHeaders = await headers();
  const { auth } = await import("@/lib/auth");
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session) redirect("/sign-in");
  const account = await getAccountAccess(session.user.id);
  if (!account || account.isDisabled || account.isDeleted) redirect("/sign-in");
  if (account.role !== "admin") redirect("/profile");

  const twoFactorCookie = (await cookies()).get(
    ADMIN_TWO_FACTOR_COOKIE,
  )?.value;
  if (
    !hasValidAdminTwoFactorCookie(
      twoFactorCookie,
      session.user.id,
      session.session.id,
    )
  ) {
    return <AdminTwoFactorGate />;
  }

  return <AdminFrame>{children}</AdminFrame>;
}
