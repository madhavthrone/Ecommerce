"use client";

import Link from "next/link";
import "./globals.css";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body>
        <main className="page-shell route-state-page">
          <section
            aria-labelledby="global-error-title"
            aria-live="assertive"
            className="status-panel"
            role="alert"
          >
            <p className="section-kicker">Storefront unavailable</p>
            <h1 id="global-error-title">We couldn’t load the store</h1>
            <p>
              Please try again. You can also return to the storefront and come
              back later.
            </p>
            {error.digest ? (
              <p className="status-panel__reference">
                Reference: <code>{error.digest}</code>
              </p>
            ) : null}
            <div className="status-panel__actions">
              <button
                className="status-panel__action"
                onClick={reset}
                type="button"
              >
                Try again
              </button>
              <Link className="status-panel__action is-secondary" href="/">
                Go to storefront
              </Link>
            </div>
          </section>
        </main>
      </body>
    </html>
  );
}
