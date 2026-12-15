"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  AdminPagination,
  type AdminPageSize,
} from "@/components/admin/admin-pagination";
import { StoreImage } from "@/components/store/store-image";
import { formatCategoryDisplayName } from "@/lib/store-data";

type AdminReview = {
  id: string;
  productId: string;
  productName: string;
  productSlug: string;
  productSku: string;
  productCategoryName: string;
  productImageUrl: string | null;
  reviewerName: string;
  reviewerEmail: string;
  rating: number;
  body: string;
  status: ReviewStatus;
  isTest: boolean;
  createdAt: string;
};

type ReviewStatus = "pending" | "approved" | "rejected";
type ReviewView = "requests" | "all";

function isReviewStatus(value: unknown): value is ReviewStatus {
  return value === "pending" || value === "approved" || value === "rejected";
}

function isAdminReview(value: unknown): value is AdminReview {
  if (typeof value !== "object" || value === null) return false;
  const review = value as Record<string, unknown>;
  return (
    typeof review.id === "string" &&
    typeof review.productId === "string" &&
    typeof review.productName === "string" &&
    typeof review.productSlug === "string" &&
    typeof review.productSku === "string" &&
    typeof review.productCategoryName === "string" &&
    (typeof review.productImageUrl === "string" ||
      review.productImageUrl === null) &&
    typeof review.reviewerName === "string" &&
    typeof review.reviewerEmail === "string" &&
    typeof review.rating === "number" &&
    typeof review.body === "string" &&
    isReviewStatus(review.status) &&
    typeof review.isTest === "boolean" &&
    typeof review.createdAt === "string"
  );
}

export function ReviewManager() {
  const [view, setView] = useState<ReviewView>("requests");
  const [reviews, setReviews] = useState<AdminReview[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<AdminPageSize>(25);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const status = view === "requests" ? "pending" : "all";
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
    update: { status: "approved" | "rejected" },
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

  async function deleteReview(review: AdminReview) {
    if (
      !window.confirm(
        `Permanently delete the review for ${review.productName}? This cannot be undone.`,
      )
    ) {
      return;
    }

    setBusyId(review.id);
    setError("");
    try {
      const response = await fetch(
        `/api/admin/reviews/${encodeURIComponent(review.id)}`,
        { method: "DELETE" },
      );
      const result = (await response.json()) as { message?: string };
      if (!response.ok) {
        throw new Error(result.message ?? "Could not delete review.");
      }
      await loadReviews();
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "Could not delete this review right now.",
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
      </header>

      <div aria-label="Review lists" className="admin-review-tabs" role="group">
        <button
          aria-pressed={view === "requests"}
          className={view === "requests" ? "is-selected" : ""}
          onClick={() => {
            setView("requests");
            setPage(1);
          }}
          type="button"
        >
          Review requests
        </button>
        <button
          aria-pressed={view === "all"}
          className={view === "all" ? "is-selected" : ""}
          onClick={() => {
            setView("all");
            setPage(1);
          }}
          type="button"
        >
          All reviews
        </button>
      </div>

      {error ? (
        <div className="admin-inline-error" role="alert">
          <span>{error}</span>
          <button onClick={() => void loadReviews()} type="button">Retry</button>
        </div>
      ) : null}
      {loading ? <p className="admin-reviews-empty">Loading reviews…</p> : null}
      {!loading && !error && reviews.length === 0 ? (
        <p className="admin-reviews-empty">
          {view === "requests" ? "No pending review requests." : "No reviews yet."}
        </p>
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
              <div className="admin-review-card__product">
                <div className="admin-review-card__product-image">
                  <StoreImage
                    alt=""
                    aria-hidden="true"
                    fill
                    sizes="64px"
                    src={review.productImageUrl ?? "/products/bead-object.svg"}
                    unoptimized
                  />
                </div>
                <div className="admin-review-card__product-details">
                  <p className="section-kicker">Reviewed product</p>
                  <h2>
                    <Link
                      href={`/admin/products/${encodeURIComponent(review.productId)}/edit`}
                    >
                      {review.productName}
                    </Link>
                  </h2>
                  <p className="admin-review-card__product-meta">
                    {formatCategoryDisplayName(review.productCategoryName)} · SKU {review.productSku}
                  </p>
                  {review.isTest ? (
                    <span className="review-test-pill">TEST REVIEW</span>
                  ) : null}
                </div>
              </div>
              <p
                aria-label={`${review.rating} out of 5 stars`}
                className="admin-review-card__rating"
              >
                {review.rating} <span aria-hidden="true">★</span>
              </p>
            </div>
            <p className="admin-review-card__body">{review.body}</p>
            <p className="admin-review-card__byline">
              {review.reviewerName} · {review.reviewerEmail} ·{" "}
              {new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(
                new Date(review.createdAt),
              )}
            </p>
            <div className="admin-review-card__actions">
              <span className={`admin-review-card__status is-${review.status}`}>
                {review.status}
              </span>
              {view === "requests" && review.status === "pending" ? (
                <>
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
                </>
              ) : null}
              {view === "all" ? (
                <button
                  className="admin-review-card__delete"
                  disabled={busyId === review.id}
                  onClick={() => void deleteReview(review)}
                  type="button"
                >
                  Delete
                </button>
              ) : null}
            </div>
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
