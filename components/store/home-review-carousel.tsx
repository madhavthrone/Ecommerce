"use client";

import { useRef } from "react";

const demoReviews = [
  {
    id: "demo-review-one",
    rating: 5,
    body: "Sample copy for previewing how an approved customer review could look.",
    reviewerName: "Demo reviewer",
  },
  {
    id: "demo-review-two",
    rating: 5,
    body: "Static demo content only; this does not describe a real customer experience.",
    reviewerName: "Demo reviewer",
  },
  {
    id: "demo-review-three",
    rating: 5,
    body: "Use this sample card to preview the review carousel layout on the storefront.",
    reviewerName: "Demo reviewer",
  },
];

export function HomeReviewCarousel() {
  const railRef = useRef<HTMLDivElement>(null);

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
          <p className="section-kicker">Review carousel preview</p>
          <h2 id="home-reviews-title">A little love for Tulsimalas.</h2>
          <p className="home-reviews__sample-note">
            Static demo copy and illustrative ratings only—not real customer
            reviews or feedback.
          </p>
        </div>
        {demoReviews.length > 1 ? (
          <div
            className="home-reviews__controls"
            aria-label="Demo review carousel controls"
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
        aria-label="Static demo review cards"
      >
        {demoReviews.map((review) => (
          <article className="home-review-card is-demo" key={review.id}>
            <span className="home-review-card__demo-label">
              Demo · not customer feedback
            </span>
            <div
              className="home-review-card__stars"
              aria-label={`Illustrative ${review.rating} out of 5 rating, demo only`}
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
