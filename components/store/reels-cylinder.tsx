"use client";

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  prefersReducedMotion,
  reelsMotion,
} from "@/components/store/motion-config";
import { getVisibleReelOffsets } from "@/lib/reel-window";

export type StoreReel = {
  id: string;
  shortcode: string;
  url: string;
  title: string | null;
  caption: string | null;
  sortOrder: number;
};

export function ReelsSkeleton() {
  return (
    <section
      className="reels-section page-shell reels-section--loading"
      aria-label="Loading Instagram reels"
      aria-busy="true"
    >
      <div className="reels-section__heading">
        <div>
          <p className="section-kicker">From our Instagram</p>
          <h2>Little moments, shared.</h2>
        </div>
      </div>
      <div className="reels-skeleton">
        <span />
        <span />
        <span />
      </div>
    </section>
  );
}

export function ReelsCylinder({ reels }: { reels: StoreReel[] }) {
  const [index, setIndex] = useState(0);
  const safeReels = useMemo(
    () =>
      Array.isArray(reels)
        ? reels.filter(
            (reel): reel is StoreReel =>
              Boolean(reel) &&
              typeof reel.id === "string" &&
              typeof reel.shortcode === "string" &&
              typeof reel.url === "string",
          )
        : [],
    [reels],
  );
  const reelCount = safeReels.length;
  const canLoop = reelCount > 1;
  const currentIndex = reelCount
    ? canLoop
      ? ((index % reelCount) + reelCount) % reelCount
      : Math.max(0, Math.min(index, reelCount - 1))
    : 0;
  const [autoPlaying, setAutoPlaying] = useState(false);
  const embedRequested = true;
  const [embedLoading, setEmbedLoading] = useState(true);
  const [embedError, setEmbedError] = useState(false);
  const [embedRetry, setEmbedRetry] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [inView, setInView] = useState(false);
  const [fallback, setFallback] = useState(false);
  const [compact, setCompact] = useState(false);
  const [viewportWidth, setViewportWidth] = useState(0);
  const sectionRef = useRef<HTMLElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const pointerRef = useRef<{ x: number; time: number } | null>(null);
  const wheelRef = useRef(0);
  const embedTimeoutRef = useRef<number | null>(null);
  const active = safeReels[currentIndex];

  const clearEmbed = useCallback(() => {
    if (embedTimeoutRef.current !== null)
      window.clearTimeout(embedTimeoutRef.current);
    embedTimeoutRef.current = null;
    setEmbedError(false);
    setEmbedLoading(true);
  }, []);

  const go = useCallback(
    (delta: number) => {
      clearEmbed();
      setIndex((current) =>
        canLoop
          ? current + delta
          : Math.max(0, Math.min(reelCount - 1, current + delta)),
      );
    },
    [canLoop, clearEmbed, reelCount],
  );

  const jumpTo = useCallback(
    (nextIndex: number) => {
      clearEmbed();
      if (!canLoop) {
        setIndex(Math.max(0, Math.min(reelCount - 1, nextIndex)));
        return;
      }
      const cycle = Math.floor(index / reelCount);
      const candidates = [
        nextIndex + (cycle - 1) * reelCount,
        nextIndex + cycle * reelCount,
        nextIndex + (cycle + 1) * reelCount,
      ];
      setIndex(
        candidates.reduce((closest, candidate) =>
          Math.abs(candidate - index) < Math.abs(closest - index)
            ? candidate
            : closest,
        ),
      );
    },
    [canLoop, clearEmbed, index, reelCount],
  );

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setCompact(window.matchMedia("(max-width: 767px)").matches);
      setViewportWidth(window.innerWidth);
      const lowMemory =
        navigator.hardwareConcurrency !== undefined &&
        navigator.hardwareConcurrency <= 4;
      const no3d =
        typeof CSS === "undefined" ||
        !CSS.supports("transform-style", "preserve-3d") ||
        !CSS.supports("perspective", "1400px");
      setFallback(
        window.innerWidth < 360 || lowMemory || no3d || prefersReducedMotion(),
      );
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.25 },
    );
    observer.observe(section);

    const onVisibility = () => {
      if (document.hidden) {
        setInView(false);
      } else {
        const rect = section.getBoundingClientRect();
        setInView(rect.bottom > 0 && rect.top < window.innerHeight);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  useEffect(() => {
    if (!autoPlaying || !inView || prefersReducedMotion() || document.hidden)
      return;
    const timer = window.setInterval(() => go(1), reelsMotion.autoAdvanceMs);
    return () => window.clearInterval(timer);
  }, [autoPlaying, go, inView]);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || prefersReducedMotion()) return;

    gsap.registerPlugin(ScrollTrigger);
    const cards = Array.from(
      section.querySelectorAll<HTMLElement>(".reel-cylinder__card"),
    )
      .filter((card) => getComputedStyle(card).visibility !== "hidden")
      .sort(
        (left, right) =>
          left.getBoundingClientRect().left -
          right.getBoundingClientRect().left,
      )
      .map((card) => card.querySelector<HTMLElement>(".reel-cylinder__visual"))
      .filter((visual): visual is HTMLElement => visual !== null);

    if (!cards.length) return;

    const context = gsap.context(() => {
      gsap.fromTo(
        cards,
        {
          y: () => -Math.max(window.innerHeight * 0.72, 280),
          rotation: -3,
          opacity: 0,
          transformOrigin: "center top",
        },
        {
          y: 0,
          rotation: 0,
          opacity: 1,
          duration: 1.05,
          ease: "bounce.out",
          stagger: 0.13,
          clearProps: "transform,opacity,transformOrigin",
          scrollTrigger: {
            trigger: section,
            start: "top 74%",
            once: true,
          },
        },
      );
    }, section);

    return () => context.revert();
  }, []);

  useEffect(() => {
    embedTimeoutRef.current = window.setTimeout(() => {
      setEmbedLoading(false);
      setEmbedError(true);
      setAutoPlaying(false);
    }, reelsMotion.embedTimeoutMs);
    return () => {
      if (embedTimeoutRef.current !== null)
        window.clearTimeout(embedTimeoutRef.current);
    };
  }, [active?.shortcode, embedRetry]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (modalOpen) return;
      if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
        event.preventDefault();
        go(-1);
      }
      if (event.key === "ArrowDown" || event.key === "ArrowRight") {
        event.preventDefault();
        go(1);
      }
      if (event.key === "Home") {
        event.preventDefault();
        jumpTo(0);
      }
      if (event.key === "End") {
        event.preventDefault();
        jumpTo(reelCount - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, jumpTo, modalOpen, reelCount]);

  useEffect(() => {
    if (!modalOpen) return;
    previousFocusRef.current = document.activeElement as HTMLElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    modalRef.current?.querySelector<HTMLElement>("button")?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setModalOpen(false);
      if (event.key !== "Tab") return;
      const focusable = modalRef.current?.querySelectorAll<HTMLElement>(
        "button,a,iframe,[tabindex]:not([tabindex='-1'])",
      );
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      previousFocusRef.current?.focus();
    };
  }, [modalOpen]);

  const visibleOffsets = useMemo(
    () => getVisibleReelOffsets(reelCount),
    [reelCount],
  );

  if (!active) return null;

  return (
    <section
      ref={sectionRef}
      id="instagram-reels"
      className={`reels-section page-shell${fallback ? " is-fallback" : ""}${compact ? " is-compact" : ""}`}
      role="region"
      aria-roledescription="carousel"
      aria-label="Instagram reels"
      tabIndex={0}
      onPointerDown={(event) => {
        if (
          event.target instanceof Element &&
          event.target.closest("button, a, iframe, input, select, textarea")
        )
          return;
        pointerRef.current = { x: event.clientX, time: performance.now() };
        event.currentTarget.setPointerCapture(event.pointerId);
        setAutoPlaying(false);
      }}
      onPointerUp={(event) => {
        if (!pointerRef.current) return;
        const distance = event.clientX - pointerRef.current.x;
        const elapsed = Math.max(
          performance.now() - pointerRef.current.time,
          1,
        );
        pointerRef.current = null;
        if (
          Math.abs(distance) > reelsMotion.dragThresholdPx ||
          Math.abs(distance / elapsed) > reelsMotion.dragInertiaThreshold
        )
          go(distance < 0 ? 1 : -1);
      }}
      onPointerCancel={() => {
        pointerRef.current = null;
      }}
      onWheel={(event) => {
        const now = Date.now();
        const amount =
          Math.abs(event.deltaX) > Math.abs(event.deltaY)
            ? event.deltaX
            : event.deltaY;
        if (
          Math.abs(amount) < 18 ||
          now - wheelRef.current < reelsMotion.wheelDebounceMs
        )
          return;
        const delta = amount > 0 ? 1 : -1;
        if (
          canLoop ||
          (delta > 0 ? currentIndex < reelCount - 1 : currentIndex > 0)
        ) {
          event.preventDefault();
          wheelRef.current = now;
          go(delta);
        }
      }}
    >
      <header className="reels-section__heading">
        <div>
          <p className="section-kicker">From our Instagram</p>
          <h2>Little moments, shared.</h2>
        </div>
        <a
          href="#"
          aria-label="Official Instagram profile"
          onClick={(event) => event.preventDefault()}
        >
          Follow us ↗
        </a>
      </header>
      <div className="reel-cylinder">
        <div className="reel-cylinder__glow" />
        <div className="reel-cylinder__drum">
          {visibleOffsets.map((offset) => {
            const virtualIndex = index + offset;
            const reelIndex = canLoop
              ? ((virtualIndex % reelCount) + reelCount) % reelCount
              : virtualIndex;
            const reel = safeReels[reelIndex];
            if (!reel) return null;
            const center = offset === 0;
            const distance = Math.abs(offset);
            const angle =
              offset * (compact ? 14 : reelCount >= 8 ? 360 / reelCount : 22);
            const radians = (angle * Math.PI) / 180;
            const radius = compact
              ? Math.min(420, Math.max(280, viewportWidth * 0.92))
              : 700;
            const x = compact
              ? offset * Math.min(170, viewportWidth * 0.48)
              : Math.sin(radians) * radius;
            const z = (Math.cos(radians) - 1) * radius;
            const opacity =
              distance === 0
                ? 1
                : distance === 1
                  ? 0.55
                  : Math.max(0.16, 0.34 - distance * 0.018);
            const scale = Math.max(0.58, 1 - distance * 0.035);
            return (
              <article
                key={reel.id}
                aria-hidden={distance > 0}
                aria-label={`${reelIndex + 1} of ${reelCount}: ${reel.title || "Instagram reel"}`}
                role="group"
                aria-roledescription="slide"
                className={`reel-cylinder__card${center ? " is-center" : ""}`}
                style={{
                  transform: compact
                    ? `translate(-50%, -50%) translateX(${x}px) scale(${scale})`
                    : `translate(-50%, -50%) translate3d(${x}px, 0, ${z}px) rotateY(${-angle}deg) scale(${scale})`,
                  zIndex: reelCount - distance,
                  opacity,
                  visibility: "visible",
                  filter:
                    distance >= 2 && !prefersReducedMotion()
                      ? `blur(${Math.min(distance * 1.5, 3)}px)`
                      : undefined,
                }}
              >
                <div className="reel-cylinder__visual">
                  {embedRequested && (!center || !embedError) && !modalOpen ? (
                    <iframe
                      key={`${reel.id}-${center ? embedRetry : 0}`}
                      src={`https://www.instagram.com/reel/${encodeURIComponent(reel.shortcode)}/embed`}
                      title={`Instagram reel: ${reel.title || "Reel"}`}
                      loading="eager"
                      scrolling="no"
                      allow="encrypted-media; picture-in-picture; fullscreen"
                      onLoad={() => {
                        if (center) {
                          setEmbedLoading(false);
                          if (embedTimeoutRef.current !== null)
                            window.clearTimeout(embedTimeoutRef.current);
                        }
                      }}
                    />
                  ) : null}
                  {center && embedError ? (
                    <div className="reel-cylinder__placeholder">
                      <span
                        className="reel-cylinder__instagram"
                        aria-hidden="true"
                      >
                        ◎
                      </span>
                      {center ? (
                        <>
                          <button
                            type="button"
                            className="reel-cylinder__play"
                            onClick={() => {
                              setEmbedError(false);
                              setEmbedLoading(true);
                              setEmbedRetry((attempt) => attempt + 1);
                            }}
                            aria-label="Retry loading Instagram reel"
                          >
                            ↻<span>Retry reel</span>
                          </button>
                          <div className="reel-cylinder__copy">
                            <strong>
                              {reel.title || "From our Instagram"}
                            </strong>
                            {reel.caption ? <p>{reel.caption}</p> : null}
                          </div>
                        </>
                      ) : null}
                    </div>
                  ) : null}
                  {center && embedLoading ? (
                    <div
                      className="reel-cylinder__loading"
                      aria-label="Loading Instagram reel"
                    >
                      <span />
                    </div>
                  ) : null}
                </div>
                <a
                  className="reel-cylinder__open"
                  href={reel.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  tabIndex={distance <= 2 ? 0 : -1}
                  aria-hidden={distance > 2}
                >
                  Open on Instagram ↗
                </a>
              </article>
            );
          })}
        </div>
      </div>
      <div className="reels-section__controls">
        <button
          type="button"
          onClick={() => go(-1)}
          disabled={!canLoop && currentIndex === 0}
          aria-label="Previous reel"
        >
          ←
        </button>
        <span aria-live="polite">
          {currentIndex + 1} <i>/</i> {reelCount}
        </span>
        <button
          type="button"
          onClick={() => go(1)}
          disabled={!canLoop && currentIndex === reelCount - 1}
          aria-label="Next reel"
        >
          →
        </button>
        <button
          type="button"
          onClick={() => setAutoPlaying((current) => !current)}
          aria-label={
            autoPlaying
              ? "Pause automatic reel rotation"
              : "Play automatic reel rotation"
          }
        >
          {autoPlaying ? "Ⅱ" : "▶"}
        </button>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          aria-label="Expand current reel"
        >
          ↗
        </button>
      </div>
      <nav className="reels-section__dots" aria-label="Choose a reel">
        {safeReels.map((reel, dotIndex) => (
          <button
            key={reel.id}
            type="button"
            className={dotIndex === index ? "is-active" : ""}
            aria-label={`Go to reel ${dotIndex + 1}`}
            aria-current={dotIndex === currentIndex ? "true" : undefined}
            onClick={() => jumpTo(dotIndex)}
          />
        ))}
      </nav>
      <p className="sr-only" aria-live="polite">
        Reel {currentIndex + 1} of {reelCount}:{" "}
        {active.title || "Instagram reel"}
      </p>
      <ul className="sr-only">
        {safeReels.map((reel) => (
          <li key={reel.id}>
            <a href={reel.url}>{reel.title || "Instagram reel"}</a>
          </li>
        ))}
      </ul>
      {embedRequested ? (
        <p className="reels-section__privacy">
          Reel embeds load content from Instagram as the page loads.
        </p>
      ) : null}
      {embedError ? (
        <p className="reels-section__fallback">
          Instagram did not load.{" "}
          <a href={active.url} target="_blank" rel="noopener noreferrer">
            Open on Instagram
          </a>
        </p>
      ) : null}
      {modalOpen ? (
        <div
          className="reels-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setModalOpen(false);
          }}
        >
          <div
            ref={modalRef}
            className="reels-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`Expanded reel: ${active.title || "Instagram reel"}`}
          >
            <button
              type="button"
              className="reels-modal__close"
              onClick={() => setModalOpen(false)}
              aria-label="Close reel"
            >
              ×
            </button>
            {modalOpen ? (
              <iframe
                src={`https://www.instagram.com/reel/${encodeURIComponent(active.shortcode)}/embed`}
                title={`Instagram reel: ${active.title || "Reel"}`}
                loading="eager"
                scrolling="no"
                allow="encrypted-media; picture-in-picture; fullscreen"
              />
            ) : null}
            <a href={active.url} target="_blank" rel="noopener noreferrer">
              Open on Instagram ↗
            </a>
          </div>
        </div>
      ) : null}
    </section>
  );
}
