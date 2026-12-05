"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AdminPagination,
  type AdminPageSize,
} from "@/components/admin/admin-pagination";

type AdminReview = {
  id: string;
  productName: string;
  productSlug: string;
  reviewerName: string;
  reviewerEmail: string;
  rating: number;
  body: string;
  status: string;
  isTest: boolean;
  createdAt: string;
};

type ReviewStatus = "pending" | "approved" | "rejected";

function isAdminReview(value: unknown): value is AdminReview {
  if (typeof value !== "object" || value === null) return false;
  const review = value as Record<string, unknown>;
  return (
    typeof review.id === "string" &&
    typeof review.productName === "string" &&
    typeof review.productSlug === "string" &&
    typeof review.reviewerName === "string" &&
    typeof review.reviewerEmail === "string" &&
    typeof review.rating === "number" &&
    typeof review.body === "string" &&
    typeof review.status === "string" &&
    typeof review.isTest === "boolean" &&
    typeof review.createdAt === "string"
  );
}

export function ReviewManager() {
  const [status, setStatus] = useState<ReviewStatus>("pending");
  const [reviews, setReviews] = useState<AdminReview[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<AdminPageSize>(25);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const pageCount = Math.max(1, Math.ceil(reviews.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pagedReviews = reviews.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  const loadReviews = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/reviews?status=${status}`, {
        cache: "no-store",
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        const message =
          typeof result === "object" &&
          result !== null &&
          "message" in result &&
          typeof result.message === "string"
            ? result.message
            : "Could not load reviews.";
        throw new Error(message);
      }
      if (
        typeof result !== "object" ||
        result === null ||
        !("reviews" in result) ||
        !Array.isArray(result.reviews) ||
        !result.reviews.every(isAdminReview)
      ) {
        throw new Error("The admin review response was invalid.");
      }
      setReviews(result.reviews);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Could not load reviews right now.",
      );
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadReviews();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadReviews]);

  async function updateReview(
    review: AdminReview,
    update: { status?: "approved" | "rejected"; isTest?: boolean },
  ) {
    setBusyId(review.id);
    setError("");
    try {
      const response = await fetch(`/api/admin/reviews/${encodeURIComponent(review.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(update),
      });
      const result = (await response.json()) as { message?: string };
      if (!response.ok) {
        throw new Error(result.message ?? "Could not update review.");
      }
      await loadReviews();
    } catch (updateError) {
      setError(
        updateError instanceof Error
          ? updateError.message
          : "Could not update this review right now.",
      );
    } finally {
      setBusyId("");
    }
  }

  return (
    <section className="admin-page admin-reviews-page">
      <header className="admin-page-header">
        <div>
          <p className="section-kicker">Customer content</p>
          <h1>Product reviews</h1>
          <p>Only reviews from completed, paid orders can be submitted. Approve before publishing.</p>
        </div>
        <label className="admin-review-filter">
          Review status
          <select
            onChange={(event) => {
              setStatus(event.currentTarget.value as ReviewStatus);
              setPage(1);
            }}
            value={status}
          >
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </label>
      </header>

      {error ? (
        <div className="admin-inline-error" role="alert">
          <span>{error}</span>
          <button onClick={() => void loadReviews()} type="button">Retry</button>
        </div>
      ) : null}
      {loading ? <p className="admin-reviews-empty">Loading reviews…</p> : null}
      {!loading && !error && reviews.length === 0 ? (
        <p className="admin-reviews-empty">No {status} reviews.</p>
      ) : null}

      {!loading && !error ? (
        <AdminPagination
          itemLabel="reviews"
          onPageChange={setPage}
          onPageSizeChange={(nextPageSize) => {
            setPageSize(nextPageSize);
            setPage(1);
          }}
          page={currentPage}
          pageSize={pageSize}
          placement="summary"
          total={reviews.length}
        />
      ) : null}
      <div className="admin-reviews-list">
        {pagedReviews.map((review) => (
          <article className="admin-review-card" key={review.id}>
            <div className="admin-review-card__header">
              <div>
                <p className="section-kicker">{review.productName}</p>
                <h2>{review.rating} / 5 stars</h2>
              </div>
            </div>
            <p className="admin-review-card__body">{review.body}</p>
            <p className="admin-review-card__byline">
              {review.reviewerName} · {review.reviewerEmail} ·{" "}
              {new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(
                new Date(review.createdAt),
              )}
            </p>
            <label className="admin-review-test-toggle">
              <input
                checked={review.isTest}
                disabled={busyId === review.id}
                onChange={(event) =>
                  void updateReview(review, { isTest: event.currentTarget.checked })
                }
                type="checkbox"
              />
              Mark as test data (shows a TEST pill publicly if approved)
            </label>
            {review.status === "pending" ? (
              <div className="admin-review-card__actions">
                <button
                  disabled={busyId === review.id}
                  onClick={() => void updateReview(review, { status: "approved" })}
                  type="button"
                >
                  Approve
                </button>
                <button
                  disabled={busyId === review.id}
                  onClick={() => void updateReview(review, { status: "rejected" })}
                  type="button"
                >
                  Reject
                </button>
              </div>
            ) : null}
          </article>
        ))}
      </div>
      {!loading && !error ? (
        <AdminPagination
          itemLabel="reviews"
          onPageChange={setPage}
          onPageSizeChange={(nextPageSize) => {
            setPageSize(nextPageSize);
            setPage(1);
          }}
          page={currentPage}
          pageSize={pageSize}
          placement="navigation"
          total={reviews.length}
        />
      ) : null}
    </section>
  );
}
