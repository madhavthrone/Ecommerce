"use client";

import { useState } from "react";

export function BeadRating({
  name = "review-rating",
  value,
  onChange,
  disabled = false,
}: {
  name?: string;
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const shown = hovered ?? value;

  return (
    <fieldset
      className="product-review-form__rating"
      disabled={disabled}
      onBlur={(event) => {
        const nextTarget = event.relatedTarget;
        if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) {
          setHovered(null);
        }
      }}
      onMouseLeave={() => setHovered(null)}
    >
      <legend>Rating</legend>
      <div className="product-review-form__rating-stars">
        {[1, 2, 3, 4, 5].map((score) => {
          const filled = score <= shown;
          return (
            <label
              className={`product-review-form__rating-option${filled ? " is-selected" : ""}`}
              key={score}
            >
              <input
                checked={value === score}
                name={name}
                onChange={() => onChange(score)}
                onFocus={() => setHovered(score)}
                onMouseEnter={() => setHovered(score)}
                required={score === 1}
                type="radio"
                value={score}
              />
              <span aria-hidden="true">{filled ? "★" : "☆"}</span>
              <span className="sr-only">
                {score} {score === 1 ? "star" : "stars"}
              </span>
            </label>
          );
        })}
      </div>
      <span aria-live="polite" className="sr-only">
        {value === 0
          ? "Select a rating from 1 to 5 stars"
          : `${value} out of 5 stars selected`}
      </span>
    </fieldset>
  );
}
