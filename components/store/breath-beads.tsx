"use client";

import { useRef, useState } from "react";
import type { PointerEvent } from "react";

export function BreathBeads() {
  const elementRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);

  function move(event: PointerEvent<HTMLDivElement>) {
    if (!dragging || event.pointerType !== "mouse") return;
    const bounds = elementRef.current?.getBoundingClientRect();
    if (!bounds) return;
    const progress = Math.max(-1, Math.min(1, ((event.clientX - bounds.left) / bounds.width - 0.5) * 2));
    event.currentTarget.style.setProperty("--breath-swing", `${progress * 18}deg`);
  }

  function stop(event: PointerEvent<HTMLDivElement>) {
    setDragging(false);
    event.currentTarget.style.setProperty("--breath-swing", "0deg");
  }

  return (
    <div
      aria-label="Interactive bead breath exercise"
      className={`breath-beads${dragging ? " is-dragging" : ""}`}
      onPointerCancel={stop}
      onPointerDown={(event) => {
        if (event.pointerType !== "mouse") return;
        setDragging(true);
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={move}
      onPointerUp={stop}
      ref={elementRef}
      role="img"
    >
      <span />
      <span />
      <span />
      <span />
      <span />
    </div>
  );
}
