"use client";

import Link from "next/link";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="admin-page">
      <section
        aria-labelledby="admin-error-title"
        aria-live="assertive"
        className="status-panel"
        role="alert"
      >
        <p className="section-kicker">Store management</p>
        <h1 id="admin-error-title">This workspace couldn’t load</h1>
        <p>
          Your changes may not have been saved. Try again, or return to the
          overview before continuing.
        </p>
        {error.digest ? (
          <p className="status-panel__reference">
            Reference: <code>{error.digest}</code>
          </p>
        ) : null}
        <div className="status-panel__actions">
          <button className="status-panel__action" onClick={reset} type="button">
            Try again
          </button>
          <Link className="status-panel__action is-secondary" href="/admin">
            Admin overview
          </Link>
        </div>
      </section>
    </div>
  );
}
