import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { CheckoutView } from "@/components/store/checkout-view";
import { hasAuthEnvironment } from "@/lib/auth-env";
import { isAccountAvailable } from "@/lib/account-access";

export const metadata: Metadata = {
  title: "Checkout",
  description: "Confirm delivery details and review your order.",
};

export const instant = false;

export default async function CheckoutPage() {
  await connection();
  if (!hasAuthEnvironment()) {
    return (
      <main className="page-shell min-h-[55vh] py-16 md:py-24">
        <section className="empty-state mx-auto max-w-2xl">
          <p className="section-kicker">Checkout</p>
          <h1 className="mt-4 text-3xl font-medium">Setup required</h1>
          <p className="mt-3 text-sm leading-7 text-store-muted">
            Authentication and the database must be configured before placing
            an order.
          </p>
        </section>
      </main>
    );
  }

  const { auth } = await import("@/lib/auth");
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/sign-in?next=/checkout");
  if (!(await isAccountAvailable(session.user.id))) redirect("/sign-in?next=/checkout");
  if (!session.user.emailVerified) {
    return (
      <main className="page-shell min-h-[55vh] py-16 md:py-24">
        <section className="empty-state mx-auto max-w-2xl">
          <p className="section-kicker">Checkout</p>
          <h1 className="mt-4 text-3xl font-medium">Verify your email first</h1>
          <p className="mt-3 text-sm leading-7 text-store-muted">
            Your account email must be verified before an order can be placed.
            Verify it now, or return to your account and do it later.
          </p>
          <Link
            className="account-primary-link mt-5"
            href="/verify-email?next=%2Fcheckout"
          >
            Verify email
          </Link>
        </section>
      </main>
    );
  }

  return (
    <CheckoutView
      customer={{ name: session.user.name, email: session.user.email }}
    />
  );
}
