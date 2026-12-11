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
      className="bead-rating"
      disabled={disabled}
      onMouseLeave={() => setHovered(null)}
    >
      <legend>Rating</legend>
      <div className="bead-rating__row">
        {[1, 2, 3, 4, 5].map((score) => {
          const filled = score <= shown;
          return (
            <label className="bead-rating__choice" key={score}>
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
              <span
                aria-hidden="true"
                className={`bead-rating__bead${filled ? " is-filled" : ""}`}
                style={{ animationDelay: filled ? `${(score - 1) * 55}ms` : undefined }}
              />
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
