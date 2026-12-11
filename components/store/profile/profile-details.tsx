"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { fetchWithTimeout } from "@/lib/fetch-client";
import { broadcastSessionEvent } from "@/lib/session-sync";
import type { ProfileUser } from "@/components/store/profile/sections";

export function ProfileDetails({ user }: { user: ProfileUser }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [confirmRevokeAll, setConfirmRevokeAll] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteCodeSent, setDeleteCodeSent] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [deleteOtp, setDeleteOtp] = useState("");
  const actionRef = useRef(false);

  async function handleSignOut() {
    if (actionRef.current) return;
    actionRef.current = true;
    setIsPending(true);
    setMessage("");

    try {
      await authClient.signOut();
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
      const revokeResponse = await fetchWithTimeout(
        "/api/auth/revoke-sessions",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{}",
        },
      );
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

  async function handleRequestDeleteCode() {
    if (actionRef.current) return;
    actionRef.current = true;
    setIsPending(true);
    setMessage("");

    try {
      const response = await fetchWithTimeout("/api/account/deletion-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const errorMessage =
          typeof result === "object" &&
          result !== null &&
          "message" in result &&
          typeof result.message === "string"
            ? result.message
            : "Could not send a deletion code.";
        throw new Error(errorMessage);
      }
      setDeleteCodeSent(true);
      setMessage(
        typeof result === "object" &&
          result !== null &&
          "message" in result &&
          typeof result.message === "string"
          ? result.message
          : "A one-time code was sent to your account email.",
      );
    } catch (reason) {
      setMessage(
        reason instanceof Error
          ? reason.message
          : "Could not send a deletion code.",
      );
    } finally {
      actionRef.current = false;
      setIsPending(false);
    }
  }

  async function handleDeleteAccount() {
    if (
      actionRef.current ||
      deleteConfirmation !== "DELETE" ||
      !/^\d{6}$/.test(deleteOtp)
    )
      return;
    actionRef.current = true;
    setIsPending(true);
    setMessage("");

    try {
      const response = await fetchWithTimeout("/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: "DELETE", otp: deleteOtp }),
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
      setDeleteCodeSent(false);
      setDeleteConfirmation("");
      setDeleteOtp("");
    }
  }

  return (
    <section aria-labelledby="profile-state" className="altar-details">
      <p className="section-kicker">Account status</p>
      <h2 className="altar-section-title" id="profile-state">
        Account details
      </h2>
      <p className="mt-3 text-sm leading-7 text-store-muted">{user.email}</p>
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
              className="account-secondary-link !min-h-11 !px-3 !text-xs"
              disabled={isPending}
              onClick={handleSignOutAllDevices}
              type="button"
            >
              Confirm sign out all
            </button>
            <button
              className="altar-text-button"
              disabled={isPending}
              onClick={() => setConfirmRevokeAll(false)}
              type="button"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            className="altar-text-button"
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
          wishlist, and sign-in credentials. Order records are retained with
          personal details anonymized; you will no longer be able to access them
          from this account.
        </p>
        {confirmDelete ? (
          <div className="account-delete-confirm">
            {!deleteCodeSent ? (
              <div className="grid gap-3">
                <p className="text-sm text-store-muted">
                  We will email a one-time code to {user.email}. The code
                  expires in five minutes.
                </p>
                <button
                  className="account-primary-link"
                  disabled={isPending}
                  onClick={() => void handleRequestDeleteCode()}
                  type="button"
                >
                  {isPending ? "Sending code…" : "Email me a verification code"}
                </button>
              </div>
            ) : (
              <div className="grid gap-3">
                <label className="account-field" htmlFor="delete-account-otp">
                  <span>Six-digit email code</span>
                  <input
                    autoComplete="one-time-code"
                    className="account-input"
                    id="delete-account-otp"
                    inputMode="numeric"
                    maxLength={6}
                    onChange={(event) =>
                      setDeleteOtp(
                        event.currentTarget.value
                          .replace(/\D/g, "")
                          .slice(0, 6),
                      )
                    }
                    pattern="[0-9]{6}"
                    value={deleteOtp}
                  />
                </label>
                <button
                  className="altar-text-button justify-self-start"
                  disabled={isPending}
                  onClick={() => void handleRequestDeleteCode()}
                  type="button"
                >
                  Resend code
                </button>
                <label
                  className="account-field"
                  htmlFor="delete-account-confirmation"
                >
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
              </div>
            )}
            <div className="profile-actions">
              {deleteCodeSent ? (
                <button
                  className="account-delete-button"
                  disabled={
                    isPending ||
                    deleteConfirmation !== "DELETE" ||
                    !/^\d{6}$/.test(deleteOtp)
                  }
                  onClick={() => void handleDeleteAccount()}
                  type="button"
                >
                  {isPending ? "Deleting…" : "Permanently delete account"}
                </button>
              ) : null}
              <button
                className="account-secondary-link"
                disabled={isPending}
                onClick={() => {
                  setConfirmDelete(false);
                  setDeleteCodeSent(false);
                  setDeleteConfirmation("");
                  setDeleteOtp("");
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
    </section>
  );
}
