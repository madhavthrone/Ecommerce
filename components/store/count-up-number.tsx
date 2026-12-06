"use client";

import { useEffect, useRef } from "react";
import { getMotionDuration, prefersReducedMotion } from "@/components/store/motion-config";

export function CountUpNumber({ value }: { value: number }) {
  const numberRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const element = numberRef.current;
    if (!element || prefersReducedMotion() || !("IntersectionObserver" in window)) {
      return;
    }

    let frame = 0;
    const duration = getMotionDuration("--motion-counter-duration", 760);
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        const start = performance.now();
        const animate = (now: number) => {
          const progress = Math.min((now - start) / duration, 1);
          const eased = 1 - (1 - progress) ** 3;
          element.textContent = Math.floor(value * eased)
            .toString()
            .padStart(2, "0");
          if (progress < 1) frame = requestAnimationFrame(animate);
        };
        frame = requestAnimationFrame(animate);
      },
      { threshold: 0.7 },
    );

    observer.observe(element);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [value]);

  const formattedValue = value.toString().padStart(2, "0");
  return (
    <span aria-label={formattedValue} className="home-notes__number" ref={numberRef}>
      {formattedValue}
    </span>
  );
}
