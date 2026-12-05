"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function ScrollReveal({
  children,
  className = "",
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const elementRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;
    if (
      !("IntersectionObserver" in window) ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    element.classList.add("scroll-reveal--pending");
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        element.classList.add("scroll-reveal--visible");
        element.classList.remove("scroll-reveal--pending");
        observer.unobserve(element);
      },
      { threshold: 0.12, rootMargin: "0px 0px -32px 0px" },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
      element.classList.remove(
        "scroll-reveal--pending",
        "scroll-reveal--visible",
      );
    };
  }, []);

  return (
    <div
      className={`scroll-reveal ${className}`}
      ref={elementRef}
      style={{ transitionDelay: `${Math.min(delay, 240)}ms` }}
    >
      {children}
    </div>
  );
}
