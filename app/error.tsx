"use client";

import Link from "next/link";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="page-shell route-state-page">
      <section
        aria-labelledby="route-error-title"
        aria-live="assertive"
        className="status-panel"
        role="alert"
      >
        <p className="section-kicker">Something went wrong</p>
        <h1 id="route-error-title">This page couldn’t load</h1>
        <p>
          Please try again. If the problem continues, return to the storefront
          and try again later.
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
          <Link className="status-panel__action is-secondary" href="/">
            Go to storefront
          </Link>
        </div>
      </section>
    </main>
  );
}
