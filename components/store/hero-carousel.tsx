"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import type { HomepageCarouselSlide } from "@/lib/homepage-content-schema";
import { getMotionDuration, prefersReducedMotion } from "@/components/store/motion-config";

export function HeroCarousel({
  slides,
}: {
  slides: HomepageCarouselSlide[];
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const playPauseButtonRef = useRef<HTMLButtonElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const updateActiveIndex = useCallback(() => {
    const track = trackRef.current;
    if (!track?.clientWidth) return;
    setActiveIndex(
      Math.min(
        slides.length - 1,
        Math.round(track.scrollLeft / track.clientWidth),
      ),
    );
  }, [slides.length]);

  const showSlide = useCallback(
    (index: number) => {
      const track = trackRef.current;
      if (!track?.clientWidth) return;
      const nextIndex = (index + slides.length) % slides.length;
      track.scrollTo({
        left: nextIndex * track.clientWidth,
        behavior: prefersReducedMotion() ? "auto" : "smooth",
      });
      setActiveIndex(nextIndex);
    },
    [slides.length],
  );

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const observer = new ResizeObserver(updateActiveIndex);
    observer.observe(track);
    return () => observer.disconnect();
  }, [updateActiveIndex]);

  useEffect(() => {
    if (slides.length < 2) return;
    const motionPreference = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );
    const startTimer = motionPreference.matches
      ? undefined
      : window.setTimeout(() => setIsPlaying(true), 0);

    const handleMotionPreference = (event: MediaQueryListEvent) => {
      setIsPlaying(!event.matches && !document.hidden);
    };
    const handleVisibilityChange = () => {
      setIsPlaying(!document.hidden && !motionPreference.matches);
    };
    motionPreference.addEventListener("change", handleMotionPreference);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      if (startTimer !== undefined) window.clearTimeout(startTimer);
      motionPreference.removeEventListener("change", handleMotionPreference);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [slides.length]);

  useEffect(() => {
    if (!isPlaying || slides.length < 2) return;
    const timer = window.setInterval(() => {
      const track = trackRef.current;
      if (document.hidden || !track?.clientWidth) return;
      const currentIndex = Math.round(track.scrollLeft / track.clientWidth);
      showSlide(currentIndex + 1);
    }, getMotionDuration("--motion-carousel-cycle", 5000));
    return () => window.clearInterval(timer);
  }, [isPlaying, showSlide, slides.length]);

  if (!slides.length) return null;

  function moveManually(index: number) {
    setIsPlaying(false);
    showSlide(index);
  }

  function moveParallax(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || prefersReducedMotion()) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - bounds.left) / bounds.width - 0.5) * 8;
    const y = ((event.clientY - bounds.top) / bounds.height - 0.5) * 6;
    event.currentTarget.style.setProperty("--hero-parallax-x", `${-x}px`);
    event.currentTarget.style.setProperty("--hero-parallax-y", `${-y}px`);
  }

  function resetParallax(event: PointerEvent<HTMLDivElement>) {
    event.currentTarget.style.removeProperty("--hero-parallax-x");
    event.currentTarget.style.removeProperty("--hero-parallax-y");
  }

  return (
    <section
      aria-label="Homepage image carousel"
      className="home-banner-carousel"
      onFocusCapture={(event) => {
        if (event.target !== playPauseButtonRef.current) setIsPlaying(false);
      }}
      onMouseEnter={() => setIsPlaying(false)}
    >
      <div
        aria-label="Featured images"
        aria-live={isPlaying ? "off" : "polite"}
        aria-roledescription="carousel"
        className="home-banner-carousel__track"
        onPointerLeave={resetParallax}
        onPointerMove={moveParallax}
        onPointerDown={() => setIsPlaying(false)}
        onScroll={updateActiveIndex}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") {
            event.preventDefault();
            moveManually(activeIndex - 1);
          } else if (event.key === "ArrowRight") {
            event.preventDefault();
            moveManually(activeIndex + 1);
          }
        }}
        ref={trackRef}
        role="region"
        tabIndex={0}
      >
        {slides.map((slide, index) => (
          <div
            aria-label={`${index + 1} of ${slides.length}`}
            aria-roledescription="slide"
            className={`home-banner-carousel__slide${index === activeIndex ? " is-active" : ""}`}
            key={slide.id}
            role="group"
          >
            <div className="home-banner-carousel__image-parallax">
              <Image
                alt={slide.altText}
                className="home-banner-carousel__image"
                fill
                priority={index === 0}
                sizes="(max-width: 899px) 100vw, 1440px"
                src={slide.imageUrl}
              />
            </div>
          </div>
        ))}
        <div
          aria-hidden="true"
          className={`home-banner-carousel__progress${isPlaying ? " is-playing" : ""}`}
        >
          <span key={activeIndex} />
        </div>
      </div>
      {slides.length > 1 ? (
        <div
          aria-label="Carousel controls"
          className="product-carousel__controls home-banner-carousel__controls"
          role="group"
        >
          <button
            aria-label="Previous banner image"
            className="product-carousel__arrow"
            onClick={() => moveManually(activeIndex - 1)}
            type="button"
          >
            <span aria-hidden="true">‹</span>
          </button>
          <button
            aria-label={isPlaying ? "Pause slideshow" : "Play slideshow"}
            className="product-carousel__arrow home-banner-carousel__play-toggle"
            onClick={() => setIsPlaying((playing) => !playing)}
            ref={playPauseButtonRef}
            type="button"
          >
            {isPlaying ? (
              <svg aria-hidden="true" fill="currentColor" viewBox="0 0 24 24">
                <path d="M7 5h4v14H7zM15 5h4v14h-4z" />
              </svg>
            ) : (
              <svg aria-hidden="true" fill="currentColor" viewBox="0 0 24 24">
                <path d="M8 5v14l11-7z" />
              </svg>
            )}
          </button>
          <button
            aria-label="Next banner image"
            className="product-carousel__arrow"
            onClick={() => moveManually(activeIndex + 1)}
            type="button"
          >
            <span aria-hidden="true">›</span>
          </button>
        </div>
      ) : null}
    </section>
  );
}
