"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import { ProfileShell } from "@/components/store/profile/profile-shell";
import { broadcastSessionEvent } from "@/lib/session-sync";
import type { ProfileUser } from "@/components/store/profile/sections";

type AuthMode = "sign-in" | "sign-up";

type AccountUser = ProfileUser;

const authContent: Record<
  AuthMode,
  {
    title: string;
    description: string;
    button: string;
    otherLabel: string;
    otherHref: string;
    otherAction: string;
    fields: { id: string; label: string; type: string; autocomplete: string }[];
  }
> = {
  "sign-in": {
    title: "Welcome back.",
    description: "Sign in to keep your details and orders together.",
    button: "Sign in",
    otherLabel: "New to Tulsimalas?",
    otherHref: "/sign-up",
    otherAction: "Create an account",
    fields: [
      {
        id: "email",
        label: "Email address",
        type: "email",
        autocomplete: "email",
      },
      {
        id: "password",
        label: "Password",
        type: "password",
        autocomplete: "current-password",
      },
    ],
  },
  "sign-up": {
    title: "Create your account.",
    description: "A simple place to keep your profile and future orders.",
    button: "Create account",
    otherLabel: "Already have an account?",
    otherHref: "/sign-in",
    otherAction: "Sign in",
    fields: [
      {
        id: "name",
        label: "Full name",
        type: "text",
        autocomplete: "name",
      },
      {
        id: "email",
        label: "Email address",
        type: "email",
        autocomplete: "email",
      },
      {
        id: "password",
        label: "Password",
        type: "password",
        autocomplete: "new-password",
      },
      {
        id: "confirmPassword",
        label: "Confirm password",
        type: "password",
        autocomplete: "new-password",
      },
    ],
  },
};

function validatePasswordStrength(password: string): string {
  if (password.length < 8) {
    return "Password must be at least 8 characters.";
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return "Include at least one letter and one number.";
  }
  return "";
}

export function AuthPage({ mode }: { mode: AuthMode }) {
  const content = authContent[mode];
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [message, setMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const submittingRef = useRef(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current || submitted) return;

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "")
      .trim()
      .toLowerCase();
    const password = String(formData.get("password") ?? "");
    const nextFieldErrors: Record<string, string> = {};

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      nextFieldErrors.email = "Enter a valid email address.";
    }

    if (mode === "sign-up") {
      const name = String(formData.get("name") ?? "").trim();
      const confirmPassword = String(formData.get("confirmPassword") ?? "");
      if (name.length < 2) {
        nextFieldErrors.name = "Enter your full name (at least 2 characters).";
      }
      const strengthError = validatePasswordStrength(password);
      if (strengthError) {
        nextFieldErrors.password = strengthError;
      }
      if (confirmPassword !== password) {
        nextFieldErrors.confirmPassword = "Passwords do not match.";
      }
    } else if (!password.length) {
      nextFieldErrors.password = "Enter your password.";
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setMessage("Please check the highlighted fields.");
      return;
    }

    submittingRef.current = true;
    setIsPending(true);
    setFieldErrors({});
    setMessage("");

    try {
      if (mode === "sign-up") {
        const result = await authClient.signUp.email({
          name: String(formData.get("name")).trim(),
          email,
          password,
        });
        if (result.error) {
          throw new Error(result.error.message || "Could not create account.");
        }
      } else {
        const result = await authClient.signIn.email({ email, password });
        if (result.error) {
          throw new Error(result.error.message || "Could not sign in.");
        }
      }

      if (mode === "sign-up") {
        setSubmitted(true);
        broadcastSessionEvent("sign-in");
        router.push("/verify-email");
        router.refresh();
        return;
      }

      broadcastSessionEvent("sign-in");
      const requestedPath = new URLSearchParams(window.location.search).get(
        "next",
      );
      const safePath =
        requestedPath?.startsWith("/") && !requestedPath.startsWith("//")
          ? requestedPath
          : "/profile";
      router.push(safePath);
      router.refresh();
    } catch (reason) {
      setMessage(
        reason instanceof Error
          ? reason.message
          : "We could not connect to account services. Try again.",
      );
    } finally {
      submittingRef.current = false;
      setIsPending(false);
    }
  }

  return (
    <main className="page-shell py-12 md:py-20">
      <div className="account-layout">
        <section className="account-intro">
          <p className="section-kicker">Your Tulsimalas account</p>
          <h1 className="mt-4 text-4xl font-medium tracking-[-0.06em] md:text-6xl">
            {content.title}
          </h1>
          <p className="mt-5 max-w-lg text-base leading-7 text-store-muted">
            {content.description}
          </p>
        </section>

        <section className="account-card" aria-label={content.title}>
          <p className="account-notice" role="note">
            {mode === "sign-up"
              ? "Create your account first. You can verify your email now or later from your profile; verification is required before checkout."
              : "You can sign in before verifying your email. Verification is required before checkout and can be completed later from your profile."}{" "}
            A verification code may be required before checkout or account
            changes.
          </p>
          <form
            aria-busy={isPending}
            className="account-form"
            noValidate
            onSubmit={handleSubmit}
          >
            {content.fields.map((field) => {
              const fieldError = fieldErrors[field.id];
              return (
                <label
                  className="account-field"
                  htmlFor={field.id}
                  key={field.id}
                >
                  <span>{field.label}</span>
                  <input
                    aria-describedby={
                      fieldError ? `${field.id}-error` : undefined
                    }
                    aria-invalid={Boolean(fieldError)}
                    autoComplete={field.autocomplete}
                    className="account-input"
                    id={field.id}
                    name={field.id}
                    required
                    type={field.type}
                    minLength={field.type === "password" ? 8 : undefined}
                    maxLength={
                      field.type === "password"
                        ? 128
                        : field.id === "name"
                          ? 80
                          : undefined
                    }
                    disabled={isPending || submitted}
                    onChange={() => {
                      if (fieldErrors[field.id]) {
                        setFieldErrors((current) => {
                          const next = { ...current };
                          delete next[field.id];
                          return next;
                        });
                      }
                    }}
                  />
                  {field.id === "password" &&
                  mode === "sign-up" &&
                  !fieldError ? (
                    <span className="field-hint">
                      At least 8 characters with a letter and a number.
                    </span>
                  ) : null}
                  {fieldError ? (
                    <span
                      className="field-error"
                      id={`${field.id}-error`}
                      role="alert"
                    >
                      {fieldError}
                    </span>
                  ) : null}
                </label>
              );
            })}
            {message ? (
              <p
                className="account-message"
                role={submitted && mode === "sign-up" ? "status" : "alert"}
              >
                {message}
              </p>
            ) : null}
            <button
              className="account-submit"
              disabled={isPending || submitted}
              type="submit"
            >
              {isPending
                ? "Please wait…"
                : submitted
                  ? "Account created"
                  : content.button}
            </button>
          </form>
          {mode === "sign-up" && submitted ? (
            <p className="account-message" role="status">
              Account created. You can verify your email now or later from your
              profile. Verification is required before checkout.
            </p>
          ) : null}
          <p className="account-switch">
            {content.otherLabel}{" "}
            <Link href={content.otherHref}>{content.otherAction}</Link>
          </p>
          {mode === "sign-in" ? (
            <p className="account-switch">
              <Link href="/forgot-password">Forgot your password?</Link>
            </p>
          ) : null}
        </section>
      </div>
    </main>
  );
}

export function AccountPage({
  user,
  authConfigured,
}: {
  user: AccountUser | null;
  authConfigured: boolean;
}) {
  if (user) return <ProfileShell user={user} />;

  return (
    <main className="page-shell py-12 md:py-20">
      <div className="account-layout">
        <section className="account-intro">
          <p className="section-kicker">Your Tulsimalas account</p>
          <h1 className="mt-4 text-4xl font-medium tracking-[-0.06em] md:text-6xl">
            Your account.
          </h1>
          <p className="mt-5 max-w-lg text-base leading-7 text-store-muted">
            Sign in or create an account to continue to checkout.
          </p>
        </section>

        <section className="account-card" aria-labelledby="profile-state">
          <p className="section-kicker">Account status</p>
          <h2
            className="mt-3 text-2xl font-medium tracking-[-0.04em]"
            id="profile-state"
          >
            Signed out
          </h2>
          <p className="mt-3 text-sm leading-7 text-store-muted">
            {authConfigured
              ? "Sign in or create an account to view your profile details."
              : "Account access is unavailable until the local database and authentication environment are configured."}
          </p>
          <div className="profile-actions">
            <Link className="account-primary-link" href="/sign-in">
              Sign in
            </Link>
            <Link className="account-secondary-link" href="/sign-up">
              Create an account
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
