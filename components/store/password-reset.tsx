"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

export function ForgotPasswordView() {
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch("/api/auth/request-password-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          redirectTo: "/reset-password",
        }),
      });
      if (!response.ok) throw new Error("Could not request a password reset.");
      setMessage("If the account exists, a password reset link has been sent.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not request a reset.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="page-shell py-12 md:py-20">
      <div className="account-layout">
        <section className="account-intro">
          <p className="section-kicker">Account recovery</p>
          <h1 className="mt-4 text-4xl font-medium tracking-[-0.06em]">Reset password.</h1>
        </section>
        <section className="account-card" aria-label="Request password reset">
          <form className="account-form" onSubmit={submit}>
            <label className="account-field" htmlFor="reset-email">
              <span>Email address</span>
              <input
                autoComplete="email"
                className="account-input"
                id="reset-email"
                onChange={(event) => setEmail(event.target.value)}
                required
                type="email"
                value={email}
              />
            </label>
            {error ? <p className="account-message" role="alert">{error}</p> : null}
            {message ? <p className="account-message" role="status">{message}</p> : null}
            <button className="account-submit" disabled={pending} type="submit">
              {pending ? "Sending…" : "Send reset link"}
            </button>
          </form>
          <p className="account-switch"><Link href="/sign-in">Back to sign in</Link></p>
        </section>
      </div>
    </main>
  );
}

export function ResetPasswordView({ token }: { token: string }) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      setError("Use at least 8 characters with a letter and a number.");
      return;
    }
    if (password !== confirmation) {
      setError("Passwords do not match.");
      return;
    }
    setPending(true);
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword: password, token }),
      });
      if (!response.ok) throw new Error("The reset link is invalid or has expired.");
      setMessage("Password reset. You can now sign in.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not reset the password.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="page-shell py-12 md:py-20">
      <div className="account-layout">
        <section className="account-intro">
          <p className="section-kicker">Account recovery</p>
          <h1 className="mt-4 text-4xl font-medium tracking-[-0.06em]">
            Choose a new password.
          </h1>
        </section>
        <section className="account-card" aria-label="Reset password">
          {!token ? (
            <>
              <p className="account-message" role="alert">
                This reset link is invalid or incomplete.
              </p>
              <p className="account-switch">
                <Link href="/forgot-password">Request a new reset link</Link>
              </p>
            </>
          ) : (
            <form className="account-form" onSubmit={submit}>
              <label className="account-field" htmlFor="new-password">
                <span>New password</span>
                <input
                  autoComplete="new-password"
                  className="account-input"
                  id="new-password"
                  minLength={8}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  type="password"
                  value={password}
                />
              </label>
              <label className="account-field" htmlFor="confirm-new-password">
                <span>Confirm password</span>
                <input
                  autoComplete="new-password"
                  className="account-input"
                  id="confirm-new-password"
                  minLength={8}
                  onChange={(event) => setConfirmation(event.target.value)}
                  required
                  type="password"
                  value={confirmation}
                />
              </label>
              {error ? <p className="account-message" role="alert">{error}</p> : null}
              {message ? <p className="account-message" role="status">{message}</p> : null}
              <button className="account-submit" disabled={pending} type="submit">
                {pending ? "Resetting…" : "Reset password"}
              </button>
            </form>
          )}
          <p className="account-switch"><Link href="/sign-in">Back to sign in</Link></p>
        </section>
      </div>
    </main>
  );
}
