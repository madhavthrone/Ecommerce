"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import { OrderHistory } from "@/components/store/order-history";
import { fetchWithTimeout } from "@/lib/fetch-client";
import { broadcastSessionEvent } from "@/lib/session-sync";

type AuthMode = "sign-in" | "sign-up";

type AccountUser = {
  name: string;
  email: string;
  emailVerified: boolean;
  role: string;
};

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
    otherLabel: "New to Morrow?",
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
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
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
      const result =
        mode === "sign-up"
          ? await authClient.signUp.email({
              name: String(formData.get("name")).trim(),
              email,
              password,
            })
          : await authClient.signIn.email({ email, password });

      if (result.error) {
        if (
          mode === "sign-in" &&
          result.error.code === "EMAIL_NOT_VERIFIED"
        ) {
          setMessage(
            "Sign in is temporarily unavailable for this account. Try again, or contact support.",
          );
          return;
        }
        setMessage(result.error.message ?? "Unable to complete your request.");
        return;
      }

      if (mode === "sign-up") {
        setSubmitted(true);
        broadcastSessionEvent("sign-in");
        router.push("/verify-email");
        router.refresh();
        return;
      }

      broadcastSessionEvent("sign-in");
      const requestedPath = new URLSearchParams(window.location.search).get("next");
      const safePath =
        requestedPath?.startsWith("/") && !requestedPath.startsWith("//")
          ? requestedPath
          : "/profile";
      router.push(safePath);
      router.refresh();
    } catch {
      setMessage(
        "We could not connect to account services. Check the local backend setup and try again.",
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
          <p className="section-kicker">Your Morrow account</p>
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
            In local development, requested codes are saved in the private
            <code> .local-mail</code> folder. Production email delivery is not
            configured.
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
                <label className="account-field" htmlFor={field.id} key={field.id}>
                  <span>{field.label}</span>
                  <input
                    aria-describedby={fieldError ? `${field.id}-error` : undefined}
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
                  {field.id === "password" && mode === "sign-up" && !fieldError ? (
                    <span className="field-hint">
                      At least 8 characters with a letter and a number.
                    </span>
                  ) : null}
                  {fieldError ? (
                    <span className="field-error" id={`${field.id}-error`} role="alert">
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
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [confirmRevokeAll, setConfirmRevokeAll] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const actionRef = useRef(false);

  async function handleSignOut() {
    if (actionRef.current) return;
    actionRef.current = true;
    setIsPending(true);
    setMessage("");

    try {
      const result = await authClient.signOut();
      if (result.error) {
        setMessage(result.error.message ?? "Unable to sign out.");
        return;
      }
      broadcastSessionEvent("sign-out");
      router.push("/");
      router.refresh();
    } catch {
      setMessage("We could not connect to account services. Try again.");
    } finally {
      actionRef.current = false;
      setIsPending(false);
    }
  }

  async function handleSignOutAllDevices() {
    if (actionRef.current) return;
    actionRef.current = true;
    setIsPending(true);
    setMessage("");

    try {
      const revokeResponse = await fetchWithTimeout("/api/auth/revoke-sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      if (!revokeResponse.ok) {
        throw new Error("Could not sign out all devices.");
      }
      await authClient.signOut().catch(() => null);
      broadcastSessionEvent("sign-out");
      router.push("/");
      router.refresh();
    } catch (reason) {
      setMessage(
        reason instanceof Error
          ? reason.message
          : "We could not revoke other sessions. Try again.",
      );
    } finally {
      actionRef.current = false;
      setIsPending(false);
      setConfirmRevokeAll(false);
    }
  }

  async function handleDeleteAccount() {
    if (actionRef.current || deleteConfirmation !== "DELETE") return;
    actionRef.current = true;
    setIsPending(true);
    setMessage("");

    try {
      const response = await fetchWithTimeout("/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: "DELETE" }),
      });
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const errorMessage =
          typeof result === "object" &&
          result !== null &&
          "message" in result &&
          typeof result.message === "string"
            ? result.message
            : "Could not delete your account.";
        throw new Error(errorMessage);
      }
      await authClient.signOut().catch(() => null);
      broadcastSessionEvent("sign-out");
      router.push("/");
      router.refresh();
    } catch (reason) {
      setMessage(
        reason instanceof Error
          ? reason.message
          : "Could not delete your account right now.",
      );
    } finally {
      actionRef.current = false;
      setIsPending(false);
      setConfirmDelete(false);
      setDeleteConfirmation("");
    }
  }

  return (
    <main className="page-shell py-12 md:py-20">
      <div className="account-layout">
        <section className="account-intro">
          <p className="section-kicker">Your Morrow account</p>
          <h1 className="mt-4 text-4xl font-medium tracking-[-0.06em] md:text-6xl">
            {user ? "A little space that’s yours." : "Your account."}
          </h1>
          <p className="mt-5 max-w-lg text-base leading-7 text-store-muted">
            {user
              ? "Your profile brings your account details together."
              : "Sign in or create an account to continue to checkout."}
          </p>
        </section>

        <section className="account-card" aria-labelledby="profile-state">
          <p className="section-kicker">Account status</p>
          <h2
            className="mt-3 text-2xl font-medium tracking-[-0.04em]"
            id="profile-state"
          >
            {user ? `Hello, ${user.name}` : "Signed out"}
          </h2>
          {user ? (
            <>
              <p className="mt-3 text-sm leading-7 text-store-muted">
                {user.email}
              </p>
              <p className="mt-3 text-sm leading-7 text-store-muted">
                {user.emailVerified
                  ? "Email verified"
                  : "Verify your email before placing an order."}
              </p>
              {!user.emailVerified ? (
                <Link className="account-primary-link mt-4" href="/verify-email">
                  Verify email
                </Link>
              ) : null}
              {message ? (
                <p className="account-message" role="alert">
                  {message}
                </p>
              ) : null}
              <div className="profile-actions">
                <Link className="account-secondary-link" href="/orders">
                  Order history
                </Link>
                <Link className="account-secondary-link" href="/wishlist">
                  Wishlist
                </Link>
                {user.role === "admin" ? (
                  <Link className="account-secondary-link" href="/admin">
                    Manage store
                  </Link>
                ) : null}
                <button
                  className="account-primary-link"
                  disabled={isPending}
                  onClick={handleSignOut}
                  type="button"
                >
                  {isPending ? "Signing out…" : "Sign out"}
                </button>
              </div>
              <div className="mt-5 border-t border-store-line pt-4">
                {confirmRevokeAll ? (
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <span className="text-store-muted">
                      Sign out on this and every other browser/device?
                    </span>
                    <button
                      className="account-secondary-link !min-h-9 !px-3 !text-xs"
                      disabled={isPending}
                      onClick={handleSignOutAllDevices}
                      type="button"
                    >
                      Confirm sign out all
                    </button>
                    <button
                      className="text-store-muted underline"
                      disabled={isPending}
                      onClick={() => setConfirmRevokeAll(false)}
                      type="button"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    className="text-xs text-store-muted underline underline-offset-4"
                    disabled={isPending}
                    onClick={() => setConfirmRevokeAll(true)}
                    type="button"
                  >
                    Sign out of all devices
                  </button>
                )}
              </div>
              <section
                aria-labelledby="delete-account-heading"
                className="account-danger-zone"
              >
                <h3 id="delete-account-heading">Delete account</h3>
                <p>
                  This signs you out and removes your profile, saved addresses,
                  wishlist, and sign-in credentials. Order records are retained
                  with personal details anonymized; you will no longer be able
                  to access them from this account.
                </p>
                {confirmDelete ? (
                  <div className="account-delete-confirm">
                    <label className="account-field" htmlFor="delete-account-confirmation">
                      <span>Type DELETE to confirm</span>
                      <input
                        autoComplete="off"
                        className="account-input"
                        id="delete-account-confirmation"
                        maxLength={6}
                        onChange={(event) =>
                          setDeleteConfirmation(event.currentTarget.value)
                        }
                        value={deleteConfirmation}
                      />
                    </label>
                    <div className="profile-actions">
                      <button
                        className="account-delete-button"
                        disabled={isPending || deleteConfirmation !== "DELETE"}
                        onClick={() => void handleDeleteAccount()}
                        type="button"
                      >
                        {isPending ? "Deleting…" : "Permanently delete account"}
                      </button>
                      <button
                        className="account-secondary-link"
                        disabled={isPending}
                        onClick={() => {
                          setConfirmDelete(false);
                          setDeleteConfirmation("");
                        }}
                        type="button"
                      >
                        Keep my account
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    className="account-delete-button"
                    disabled={isPending}
                    onClick={() => setConfirmDelete(true)}
                    type="button"
                  >
                    Delete my account
                  </button>
                )}
              </section>
            </>
          ) : (
            <>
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
            </>
          )}
        </section>
      </div>
      {user ? <OrderHistory /> : null}
    </main>
  );
}
