"use client";

import { useEffect, useRef } from "react";

export function CustomCursor() {
  const cursorRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const cursor = cursorRef.current;
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!cursor || !finePointer.matches || reducedMotion.matches) return;

    const move = (event: PointerEvent) => {
      cursor.style.setProperty("--cursor-x", `${event.clientX}px`);
      cursor.style.setProperty("--cursor-y", `${event.clientY}px`);
      cursor.classList.add("is-visible");
      const target = event.target instanceof Element ? event.target : null;
      cursor.classList.toggle(
        "is-interactive",
        Boolean(target?.closest("a, button, input, select, textarea, [role='button']")),
      );
    };
    const leave = () => cursor.classList.remove("is-visible", "is-interactive");
    const motionChange = (event: MediaQueryListEvent) => {
      if (event.matches) leave();
    };

    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    reducedMotion.addEventListener("change", motionChange);
    return () => {
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
      reducedMotion.removeEventListener("change", motionChange);
    };
  }, []);

  return <span aria-hidden="true" className="custom-cursor" ref={cursorRef} />;
}
