"use client";

import { useRef } from "react";
import type { PublicReview } from "@/lib/public-reviews";

const sampleReviews: PublicReview[] = [
  {
    id: "sample-review-1",
    body: "Great build quality and strong thread. The beads glide effortlessly during japa. Truly satisfied with my purchase.",
    reviewerName: "Anjali Jha",
    rating: 5,
  },
  {
    id: "sample-review-2",
    body: "100% pure Tulsi wood with a smooth finish. Fits perfectly and feels very auspicious to wear daily. Fast delivery too!",
    reviewerName: "Poorva Sharma",
    rating: 5,
  },
  {
    id: "sample-review-3",
    body: "Simple, graceful aur bhakti se juda hua. Mala dekhte hi mann ko sukoon sa mila.",
    reviewerName: "Rahul Agrawal",
    rating: 5,
  },
  {
    id: "sample-review-4",
    body: "Lightweight, sturdy, and completely authentic. My whole family wears malas from here now. Highly recommend!",
    reviewerName: "Kapishwar Pandey",
    rating: 5,
  },
  {
    id: "sample-review-5",
    "body": "Original Vrindavan Tulsi! Very neat craftsmanship and respectful packaging. Worth every rupee.",    reviewerName: "Meera Nair",
    rating: 5,
  },
];

export function HomeReviewCarousel({ reviews }: { reviews: PublicReview[] }) {
  const railRef = useRef<HTMLDivElement>(null);
  const visibleReviews = reviews.length ? reviews : sampleReviews;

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
        {visibleReviews.length > 1 ? (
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
        {visibleReviews.map((review) => (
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
