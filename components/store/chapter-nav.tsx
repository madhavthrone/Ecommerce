"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

const chapters = [
  { id: "home", label: "Home", number: "00" },
  { id: "chapter-devotional-decor", label: "01", number: "01" },
  { id: "chapter-earrings", label: "02", number: "02" },
  { id: "chapter-malas-bead-necklaces", label: "03", number: "03" },
  { id: "chapter-wall-hangings", label: "04", number: "04" },
  { id: "chapter-wrist-beads", label: "05", number: "05" },
];

export function ChapterNav() {
  const [active, setActive] = useState("home");
  const pathname = usePathname();

  useEffect(() => {
    const elements = chapters
      .map((chapter) => document.getElementById(chapter.id))
      .filter((element): element is HTMLElement => Boolean(element));
    if (!elements.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible?.target.id) setActive(visible.target.id);
      },
      { rootMargin: "-35% 0px -55% 0px", threshold: [0.01, 0.25, 0.5] },
    );
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  function scrollToChapter(id: string) {
    const element = document.getElementById(id);
    if (!element) return;
    element.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
      block: "start",
    });
  }

  if (pathname !== "/") return null;

  return (
    <nav aria-label="Homepage chapters" className="chapter-nav">
      {chapters.map((chapter) => (
        <button
          aria-label={chapter.label === "Home" ? "Scroll to home" : `Scroll to chapter ${chapter.number}`}
          aria-current={active === chapter.id ? "location" : undefined}
          className={active === chapter.id ? "is-active" : ""}
          key={chapter.id}
          onClick={() => scrollToChapter(chapter.id)}
          type="button"
        >
          <span>{chapter.number}</span>
        </button>
      ))}
    </nav>
  );
}
