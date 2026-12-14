"use client";

import { useRef } from "react";

const demoReviews = [
  {
    id: "demo-review-one",
    rating: 5,
    body: "“Great build quality and strong thread. The beads glide effortlessly during japa. Truly satisfied with my purchase.”",
    reviewerName: "Anjali Jha",
  },
  {
    id: "demo-review-two",
    rating: 5,
    body: "“100% pure Tulsi wood with a smooth finish. Fits perfectly and feels very auspicious to wear daily. Fast delivery too!”",
    reviewerName: "Purva Sharma",
  },
  {
    id: "demo-review-three",
    rating: 5,
    body: "“Simple, graceful aur bhakti se juda hua. Mala dekhte hi mann ko sukoon sa mila.”",
    reviewerName: "Rahul Agrawal",
  },
  {
    id: "demo-review-four",
    rating: 5,
    body: "“Lightweight, sturdy, and completely authentic. My whole family wears malas from here now. Highly recommend!”",
    reviewerName: "Kapishwar Pandey",
  },
  {
    id: "demo-review-five",
    rating: 5,
    body: "“Original Vrindavan Tulsi! Very neat craftsmanship and respectful packaging. Worth every rupee.”",
    reviewerName: "Meera Nair",
  },
  {
    id: "demo-review-six",
    rating: 5,
    body: "“Mala bahut hi sundar hai. Mujhe ye mala kaafi pasand aayi. Sabse achhi baat ye hai ki ye asli Tulsi ki mala hai. Maine isse pehle kai jagah se Tulsi ki mala kharidi thi, lekin har baar nakli mala mili. Is baar maine achhe se check kiya aur ye genuine nikli. Quality aur sundarta dono bahut achhi hain. Main is purchase se bahut khush hoon. 🙏❤️”",
    reviewerName: "Govind Das",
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
          <h2 id="home-reviews-title">A little love for Tulsimalas.</h2>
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
