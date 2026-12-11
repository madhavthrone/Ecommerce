"use client";

import type { CSSProperties, RefObject } from "react";

export function BeadThread({
  activeStop,
  labels,
  onSelect,
  pathRef,
}: {
  activeStop: number;
  labels: string[];
  onSelect: (index: number) => void;
  pathRef: RefObject<SVGPathElement | null>;
}) {
  const knotPositions = labels.map((_, index) =>
    labels.length > 1 ? 36 + (index / (labels.length - 1)) * 928 : 500,
  );

  return (
    <div className="bead-thread" aria-label="Collection stops">
      <svg aria-hidden="true" viewBox="0 0 1000 36" preserveAspectRatio="none">
        <path className="bead-thread__base" d="M36 18 C245 18 305 8 500 18 S755 28 964 18" />
        <path
          className="bead-thread__progress"
          d="M36 18 C245 18 305 8 500 18 S755 28 964 18"
          ref={pathRef}
        />
        {knotPositions.map((position, index) => (
          <circle
            className={index === activeStop ? "bead-thread__knot is-active" : "bead-thread__knot"}
            cx={position}
            cy={index % 2 ? 15 : 20}
            key={labels[index]}
            r={index === activeStop ? 6 : 4}
          />
        ))}
      </svg>
      <div
        className="bead-thread__buttons"
        style={
          {
            "--bead-stop-count": String(Math.max(1, labels.length)),
          } as CSSProperties
        }
      >
        {labels.map((label, index) => (
          <button
            aria-label={`Go to collection ${String(index + 1).padStart(2, "0")}: ${label}`}
            aria-current={index === activeStop ? "step" : undefined}
            key={label}
            onClick={() => onSelect(index)}
            type="button"
          >
            <span>{String(index + 1).padStart(2, "0")}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
