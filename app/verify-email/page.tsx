import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { VerifyEmailView } from "@/components/store/verify-email-view";
import { getAuth } from "@/lib/auth/server";
import { hasAuthEnvironment } from "@/lib/auth-env";
import { headers } from "next/headers";

export const metadata: Metadata = {
  title: "Verify your email",
  description: "Verify your email address for your Tulsimalas account.",
};

type VerifyEmailPageProps = {
  searchParams: Promise<{ next?: string | string[] }>;
};

export const instant = false;

function safeInternalPath(path: string | undefined) {
  if (!path) return "/profile";
  try {
    const url = new URL(path, "https://tulsimalas.invalid");
    if (
      url.origin !== "https://tulsimalas.invalid" ||
      url.pathname === "/verify-email"
    ) {
      return "/profile";
    }
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "/profile";
  }
}

export default async function VerifyEmailPage({
  searchParams,
}: VerifyEmailPageProps) {
  await connection();
  if (!hasAuthEnvironment()) {
    return (
      <main className="page-shell min-h-[55vh] py-16 md:py-24">
        <section className="empty-state mx-auto max-w-2xl">
          <p className="section-kicker">Email verification</p>
          <h1 className="mt-4 text-3xl font-medium">Setup required</h1>
          <p className="mt-3 text-sm leading-7 text-store-muted">
            Authentication must be configured before verifying an account.
          </p>
        </section>
      </main>
    );
  }

  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session || !session.user) redirect("/sign-in?next=/verify-email");

  const params = await searchParams;
  const nextPath = safeInternalPath(
    Array.isArray(params.next) ? params.next[0] : params.next,
  );
  if (session.user.emailVerified) redirect(nextPath);

  return <VerifyEmailView email={session.user.email} nextPath={nextPath} />;
}
