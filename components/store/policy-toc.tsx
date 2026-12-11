"use client";

import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "@/components/store/motion-config";

type PolicyHeading = { id: string; title: string };

export function ReadingProgress({ articleId }: { articleId: string }) {
  const progressRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const article = document.getElementById(articleId);
    const fill = progressRef.current;
    if (!article || !fill) return;
    const articleElement = article;
    const progressElement = fill;
    let frame = 0;

    function updateProgress() {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        const bounds = articleElement.getBoundingClientRect();
        const articleTop = bounds.top + window.scrollY;
        const scrollable = Math.max(
          1,
          articleElement.offsetHeight - window.innerHeight,
        );
        const distance = window.scrollY - articleTop + 120;
        const ratio = Math.max(0, Math.min(1, distance / scrollable));
        progressElement.style.transform = `scaleX(${ratio})`;
        frame = 0;
      });
    }

    updateProgress();
    window.addEventListener("scroll", updateProgress, { passive: true });
    window.addEventListener("resize", updateProgress);
    return () => {
      window.removeEventListener("scroll", updateProgress);
      window.removeEventListener("resize", updateProgress);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [articleId]);

  return (
    <span aria-hidden="true" className="policy-reading-progress">
      <span ref={progressRef} />
    </span>
  );
}

export function PolicyTOC({
  articleId,
  items,
}: {
  articleId: string;
  items: PolicyHeading[];
}) {
  const [activeId, setActiveId] = useState(items[0]?.id ?? "");
  const [sheetOpen, setSheetOpen] = useState(false);
  const sheetRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const currentTitle =
    items.find((item) => item.id === activeId)?.title ?? "On this page";

  useEffect(() => {
    const headings = items
      .map((item) => document.getElementById(item.id))
      .filter((heading): heading is HTMLElement => heading !== null);
    if (!headings.length) return;
    let frame = 0;

    function updateActiveHeading() {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        const marker = window.innerHeight * 0.2;
        const passed = headings.filter(
          (heading) => heading.getBoundingClientRect().top <= marker,
        );
        const activeHeading = passed.at(-1) ?? headings[0];
        headings.forEach((heading) => {
          heading.classList.toggle("is-current", heading === activeHeading);
        });
        setActiveId(activeHeading.id);
        frame = 0;
      });
    }

    const observer = new IntersectionObserver(updateActiveHeading, {
      rootMargin: "-12% 0px -72% 0px",
      threshold: [0, 1],
    });
    headings.forEach((heading) => observer.observe(heading));
    updateActiveHeading();
    window.addEventListener("scroll", updateActiveHeading, { passive: true });
    window.addEventListener("resize", updateActiveHeading);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", updateActiveHeading);
      window.removeEventListener("resize", updateActiveHeading);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [items]);

  useEffect(() => {
    if (!sheetOpen) return;
    const sheetTrigger = triggerRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    sheetRef.current?.querySelector<HTMLElement>("button, a")?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setSheetOpen(false);
      if (event.key !== "Tab" || !sheetRef.current) return;
      const focusable = Array.from(
        sheetRef.current.querySelectorAll<HTMLElement>(
          "button:not([disabled]), a[href]",
        ),
      );
      const first = focusable[0];
      const last = focusable.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      sheetTrigger?.focus();
    };
  }, [sheetOpen]);

  function jumpTo(id: string) {
    document.getElementById(id)?.scrollIntoView({
      behavior: prefersReducedMotion() ? "instant" : "smooth",
      block: "start",
    });
    setActiveId(id);
    setSheetOpen(false);
  }

  function links() {
    return (
      <ol>
        {items.map((item) => (
          <li key={item.id}>
            <a
              aria-current={activeId === item.id ? "location" : undefined}
              className={activeId === item.id ? "is-active" : ""}
              href={`#${item.id}`}
              onClick={(event) => {
                event.preventDefault();
                jumpTo(item.id);
              }}
            >
              <span aria-hidden="true" className="policy-toc__bead" />
              {item.title}
            </a>
          </li>
        ))}
      </ol>
    );
  }

  return (
    <>
      <aside className="policy-toc policy-toc--desktop">
        <p className="policy-toc__label">On this page</p>
        <ReadingProgress articleId={articleId} />
        <nav aria-label="On this page">{links()}</nav>
      </aside>
      <div className="policy-mobile-toc">
        <button
          aria-controls="policy-toc-sheet"
          aria-expanded={sheetOpen}
          className="policy-mobile-toc__trigger"
          onClick={() => setSheetOpen(true)}
          ref={triggerRef}
          type="button"
        >
          <span>On this page</span>
          <strong>{currentTitle}</strong>
          <ReadingProgress articleId={articleId} />
        </button>
        {sheetOpen ? (
          <div
            className="policy-toc-sheet-backdrop"
            onClick={() => setSheetOpen(false)}
          >
            <section
              aria-label="On this page"
              aria-modal="true"
              className="policy-toc-sheet"
              id="policy-toc-sheet"
              onClick={(event) => event.stopPropagation()}
              ref={sheetRef}
              role="dialog"
              tabIndex={-1}
            >
              <button
                aria-label="Close contents"
                className="policy-toc-sheet__close"
                onClick={() => setSheetOpen(false)}
                type="button"
              >
                Close
              </button>
              <nav aria-label="On this page">{links()}</nav>
            </section>
          </div>
        ) : null}
      </div>
    </>
  );
}
