"use client";

import { useRef } from "react";
import type { PublicReview } from "@/lib/public-reviews";

export function HomeReviewCarousel({ reviews }: { reviews: PublicReview[] }) {
  const railRef = useRef<HTMLDivElement>(null);
  if (reviews.length === 0) return null;

  function move(direction: -1 | 1) {
    const rail = railRef.current;
    if (!rail) return;
    const card = rail.querySelector<HTMLElement>(".home-review-card");
    rail.scrollBy({
      left: direction * ((card?.offsetWidth ?? rail.clientWidth) + 16),
      behavior: "smooth",
    });
  }

  return (
    <section
      className="home-reviews page-shell"
      aria-labelledby="home-reviews-title"
    >
      <div className="home-reviews__heading">
        <div>
          <p className="section-kicker">Kind words</p>
          <h2 id="home-reviews-title">A little love for Tulsimalas.</h2>
        </div>
        {reviews.length > 1 ? (
          <div
            className="home-reviews__controls"
            aria-label="Review carousel controls"
          >
            <button
              type="button"
              onClick={() => move(-1)}
              aria-label="Previous reviews"
            >
              ←
            </button>
            <button
              type="button"
              onClick={() => move(1)}
              aria-label="Next reviews"
            >
              →
            </button>
          </div>
        ) : null}
      </div>
      <div
        className="home-reviews__rail"
        ref={railRef}
        aria-label="Customer reviews"
      >
        {reviews.map((review) => (
          <article className="home-review-card" key={review.id}>
            <div
              className="home-review-card__stars"
              aria-label={`${review.rating} out of 5 stars`}
            >
              {"★".repeat(review.rating)}
              {"☆".repeat(5 - review.rating)}
            </div>
            <blockquote>“{review.body}”</blockquote>
            <p className="home-review-card__author">{review.reviewerName}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
