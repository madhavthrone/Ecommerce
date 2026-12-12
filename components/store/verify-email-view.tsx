"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { EmailVerificationPanel } from "@/components/store/email-verification-panel";

export function VerifyEmailView({
  email,
  nextPath,
}: {
  email: string;
  nextPath: string;
}) {
  const router = useRouter();

  return (
    <main className="page-shell py-12 md:py-20">
      <div className="account-layout">
        <section className="account-intro">
          <p className="section-kicker">Your Tulsimalas account</p>
          <h1 className="mt-4 text-4xl font-medium tracking-[-0.06em] md:text-6xl">
            Verify your email.
          </h1>
          <p className="mt-5 max-w-lg text-base leading-7 text-store-muted">
            Verify your email to continue to checkout. You can also do this
            later from your account profile.
          </p>
        </section>

        <section
          className="account-card"
          aria-label="Verify your email address"
        >
          <EmailVerificationPanel
            email={email}
            onVerified={() => {
              router.push(nextPath);
              router.refresh();
            }}
          />
          <Link className="account-secondary-link mt-5" href="/profile">
            Do this later
          </Link>
        </section>
      </div>
    </main>
  );
}
