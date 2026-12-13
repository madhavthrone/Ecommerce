"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { BeadRating } from "@/components/store/profile/bead-rating";

type ReviewItem = {
  id: string;
  rating: number;
  body: string;
  reviewerName: string;
  createdAt: string;
  isTest: boolean;
};

type ReviewData = {
  reviews: ReviewItem[];
  total: number;
  averageRating: number | null;
  signedIn: boolean;
  canReview: boolean;
  existingReview: { rating: number; body: string; status: string } | null;
};

function isReviewData(value: unknown): value is ReviewData {
  if (typeof value !== "object" || value === null) return false;
  const data = value as Record<string, unknown>;
  const existingReview = data.existingReview;
  return (
    Array.isArray(data.reviews) &&
    typeof data.total === "number" &&
    (typeof data.averageRating === "number" || data.averageRating === null) &&
    typeof data.signedIn === "boolean" &&
    typeof data.canReview === "boolean" &&
    (existingReview === null ||
      (typeof existingReview === "object" &&
        existingReview !== null &&
        "rating" in existingReview &&
        "body" in existingReview &&
        "status" in existingReview &&
        typeof existingReview.rating === "number" &&
        typeof existingReview.body === "string" &&
        typeof existingReview.status === "string"))
  );
}

function responseMessage(value: unknown, fallback: string) {
  return typeof value === "object" &&
    value !== null &&
    "message" in value &&
    typeof value.message === "string"
    ? value.message
    : fallback;
}

export function ProductReviews({ slug }: { slug: string }) {
  const [data, setData] = useState<ReviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");

  const loadReviews = useCallback(async () => {
    setLoading(true);
    setError("");
    const response = await fetch(`/api/products/${encodeURIComponent(slug)}/reviews`, {
      cache: "no-store",
    });
    const result: unknown = await response.json();
    if (!response.ok) {
      throw new Error(responseMessage(result, "Could not load reviews."));
    }
    if (!isReviewData(result)) {
      throw new Error("The product reviews response was invalid.");
    }
    setData(result);
    setRating(result.existingReview?.rating ?? 0);
    setBody(result.existingReview?.body ?? "");
    setLoading(false);
  }, [slug]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadReviews().catch((loadError: unknown) => {
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Could not load reviews right now.",
        );
        setLoading(false);
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadReviews]);

  async function submitReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setMessage("");
    try {
      const response = await fetch(
        `/api/products/${encodeURIComponent(slug)}/reviews`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rating, body }),
        },
      );
      const result = (await response.json()) as { message?: string };
      if (!response.ok) {
        throw new Error(result.message ?? "Could not submit your review.");
      }
      setMessage("Thanks. Your review is waiting for approval.");
      await loadReviews();
    } catch (submitError) {
      setMessage(
        submitError instanceof Error
          ? submitError.message
          : "Could not submit your review right now.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      aria-labelledby="product-reviews-heading"
      className="product-reviews"
      id="product-reviews"
    >
      <div className="product-reviews__heading">
        <div>
          <p className="section-kicker">From customers</p>
          <h2 id="product-reviews-heading">Product reviews</h2>
        </div>
        {data && data.total > 0 ? (
          <p className="product-reviews__summary">
            <strong>{data.averageRating?.toFixed(1)} / 5</strong>
            <span>{data.total} {data.total === 1 ? "review" : "reviews"}</span>
          </p>
        ) : null}
      </div>

      {loading ? <p className="product-reviews__notice">Loading reviews…</p> : null}
      {error ? (
        <div className="product-reviews__notice" role="status">
          <p>{error}</p>
          <button onClick={() => void loadReviews().catch((loadError: unknown) => {
            setError(
              loadError instanceof Error
                ? loadError.message
                : "Could not load reviews right now.",
            );
            setLoading(false);
          })} type="button">
            Try again
          </button>
        </div>
      ) : null}

      {data ? (
        <>
          {data.reviews.length > 0 ? (
            <div className="product-reviews__list">
              {data.reviews.map((review) => (
                <article className="product-review" key={review.id}>
                  <div className="product-review__meta">
                    <strong>{review.reviewerName}</strong>
                    <span aria-label={`${review.rating} out of 5 stars`}>
                      {"★".repeat(review.rating)}
                    </span>
                    {review.isTest ? (
                      <span className="review-test-pill">TEST</span>
                    ) : null}
                    <time dateTime={review.createdAt}>
                      {new Intl.DateTimeFormat("en-IN", {
                        dateStyle: "medium",
                        timeZone: "Asia/Kolkata",
                      }).format(new Date(review.createdAt))}
                    </time>
                  </div>
                  <p>{review.body}</p>
                  <span className="product-review__verified">Verified purchase</span>
                </article>
              ))}
            </div>
          ) : (
            <p className="product-reviews__notice">
              No verified product reviews yet.
            </p>
          )}

          {data.existingReview?.status === "pending" ||
          data.existingReview?.status === "approved" ? (
            <p className="product-reviews__notice" role="status">
              {data.existingReview.status === "pending"
                ? "Your review is awaiting approval."
                : "You have already reviewed this product."}
            </p>
          ) : data.canReview ? (
            <form className="product-review-form" onSubmit={submitReview}>
              <h3>
                {data.existingReview?.status === "rejected"
                  ? "Update your review"
                  : "Share your experience"}
              </h3>
              <BeadRating name="review-rating" onChange={setRating} value={rating} />
              <label>
                Review
                <textarea
                  className="review-autogrow"
                  maxLength={2000}
                  minLength={10}
                  onChange={(event) => {
                    setBody(event.currentTarget.value);
                    const field = event.currentTarget;
                    field.style.height = "auto";
                    field.style.height = `${field.scrollHeight}px`;
                  }}
                  required
                  rows={4}
                  value={body}
                />
              </label>
              <button disabled={submitting} type="submit">
                {submitting ? "Submitting…" : "Submit for approval"}
              </button>
              <p aria-live="polite" role="status">{message}</p>
            </form>
          ) : data.signedIn ? (
            <p className="product-reviews__notice">
              Reviews are available to customers after a completed, paid order.
            </p>
          ) : (
            <p className="product-reviews__notice">
              <Link href="/sign-in">Sign in</Link> after a completed order to leave a review.
            </p>
          )}
        </>
      ) : null}
    </section>
  );
}
