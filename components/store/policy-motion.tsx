"use client";

import { useEffect, useState } from "react";
import { prefersReducedMotion } from "@/components/store/motion-config";

export function PolicyMotion() {
  useEffect(() => {
    const sections = Array.from(
      document.querySelectorAll<HTMLElement>("[data-policy-reveal]"),
    );
    if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
      sections.forEach((section) => section.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
    );
    sections.forEach((section) => {
      section.classList.add("is-reveal-pending");
      observer.observe(section);
    });
    return () => observer.disconnect();
  }, []);

  return null;
}

export function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let frame = 0;
    function update() {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        setVisible(window.scrollY > 560);
        frame = 0;
      });
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      window.removeEventListener("scroll", update);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <button
      aria-label="Back to top"
      className={`policy-back-to-top${visible ? " is-visible" : ""}`}
      onClick={() =>
        window.scrollTo({
          top: 0,
          behavior: prefersReducedMotion() ? "instant" : "smooth",
        })
      }
      type="button"
    >
      Back to top <span aria-hidden="true">↑</span>
    </button>
  );
}
