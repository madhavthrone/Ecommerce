"use client";

import { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { cardDropMotion } from "@/components/store/motion-config";

function seededRotation(seed: string, range: number) {
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    hash = Math.imul(hash ^ seed.charCodeAt(index), 16777619);
  }
  const normalized = (hash >>> 0) / 4294967295;
  return (normalized * 2 - 1) * range;
}

export function useCardDrop(enabled: boolean) {
  const rootRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!enabled || !root || window.matchMedia("(min-width: 768px)").matches) {
      return;
    }

    const cards = Array.from(
      root.querySelectorAll<HTMLElement>("[data-card-drop-id] .product-card"),
    );
    if (!cards.length) return;

    const html = document.documentElement;
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const initiallyVisible = new WeakSet<HTMLElement>();
    const hasPlayed = new WeakSet<HTMLElement>();
    const timers = new Map<HTMLElement, number>();
    const timelines = new Map<HTMLElement, gsap.core.Timeline>();
    const tracks = Array.from(
      root.querySelectorAll<HTMLElement>(".product-carousel__track"),
    );
    let visibilityObserver: IntersectionObserver | undefined;

    cards.forEach((card) => {
      if (card.getBoundingClientRect().top < window.innerHeight * 0.85) {
        initiallyVisible.add(card);
      }
    });

    const clearCard = (card: HTMLElement) => {
      const wrapper = card.closest<HTMLElement>("[data-card-drop-id]");
      const image = card.querySelector<HTMLElement>(
        ".product-card__image--primary",
      );
      const highShadow = wrapper?.querySelector<HTMLElement>(
        ".product-card__drop-shadow--high",
      );
      const finalShadow = wrapper?.querySelector<HTMLElement>(
        ".product-card__drop-shadow--final",
      );

      gsap.set(card, { clearProps: "transform,opacity" });
      if (image) gsap.set(image, { clearProps: "transform" });
      if (highShadow) gsap.set(highShadow, { opacity: 0 });
      if (finalShadow) gsap.set(finalShadow, { opacity: 0.45 });
      card.style.removeProperty("will-change");
      if (image) image.style.removeProperty("will-change");
      if (wrapper) delete wrapper.dataset.cardDropWaiting;
      const timer = timers.get(card);
      if (timer !== undefined) window.clearTimeout(timer);
      timers.delete(card);
      timelines.delete(card);
    };

    const setFinal = (card: HTMLElement, keepHidden = false) => {
      const wrapper = card.closest<HTMLElement>("[data-card-drop-id]");
      const highShadow = wrapper?.querySelector<HTMLElement>(
        ".product-card__drop-shadow--high",
      );
      const finalShadow = wrapper?.querySelector<HTMLElement>(
        ".product-card__drop-shadow--final",
      );
      gsap.set(card, {
        clearProps: "transform",
        opacity: keepHidden ? 0 : 1,
        x: 0,
        y: 0,
        rotation: 0,
        scale: 1,
      });
      if (highShadow) gsap.set(highShadow, { opacity: 0 });
      if (finalShadow) gsap.set(finalShadow, { opacity: 0.45 });
      card.style.removeProperty("will-change");
      if (!keepHidden) clearCard(card);
    };

    const tracksByCard = new Map<HTMLElement, HTMLElement>();
    cards.forEach((card) => {
      const track = card.closest<HTMLElement>(".product-carousel__track");
      if (track) tracksByCard.set(card, track);
    });

    const finishSkippedCard = (card: HTMLElement) => {
      const wrapper = card.closest<HTMLElement>("[data-card-drop-id]");
      if (!wrapper?.dataset.cardDropWaiting) return;
      delete wrapper.dataset.cardDropWaiting;
      gsap.to(card, {
        opacity: 1,
        duration: 0.3,
        ease: "power1.out",
        onComplete: () => clearCard(card),
      });
    };

    try {
      gsap.registerPlugin(ScrollTrigger);
      ScrollTrigger.config({ ignoreMobileResize: true });
      html.classList.add("js-motion");

      if ("IntersectionObserver" in window) {
        visibilityObserver = new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              if (!entry.isIntersecting) return;
              const card = (entry.target as HTMLElement).querySelector<HTMLElement>(
                ".product-card",
              );
              if (card) finishSkippedCard(card);
            });
          },
          { threshold: 0.01 },
        );
        tracks.forEach((track) => {
          track
            .querySelectorAll<HTMLElement>("[data-card-drop-id]")
            .forEach((wrapper) => visibilityObserver?.observe(wrapper));
        });
      }

      const enterCards = (batch: Element[], triggers?: ScrollTrigger[]) => {
          const ordered = batch
            .filter((card): card is HTMLElement => card instanceof HTMLElement)
            .sort(
              (left, right) =>
                left.getBoundingClientRect().left -
                right.getBoundingClientRect().left,
            );
          const velocity = Math.abs(
            triggers?.[0]?.getVelocity() ?? 0,
          );

          ordered.forEach((card, index) => {
            timelines.get(card)?.kill();
            clearCard(card);
            const wrapper = card.closest<HTMLElement>("[data-card-drop-id]");
            const track = tracksByCard.get(card);
            if (!wrapper || !track) {
              setFinal(card);
              return;
            }

            const cardBounds = wrapper.getBoundingClientRect();
            const trackBounds = track.getBoundingClientRect();
            const inHorizontalView =
              cardBounds.right > Math.max(0, trackBounds.left) &&
              cardBounds.left < Math.min(window.innerWidth, trackBounds.right);

            if (!inHorizontalView) {
              setFinal(card, true);
              wrapper.dataset.cardDropWaiting = "true";
              const timer = window.setTimeout(() => clearCard(card), 2500);
              timers.set(card, timer);
              return;
            }

            const cardIndex = wrapper.dataset.cardDropId ?? "0";
            const section = wrapper.closest<HTMLElement>(
              ".counting-ring__mobile-stop",
            );
            const cardTop = cardBounds.top;
            const sectionTop = section?.getBoundingClientRect().top ?? cardTop;
            const availableDrop = Math.max(0, cardTop - sectionTop - 8);
            const velocityBoost = cardDropMotion.velocityEnabled
              ? Math.min(80, velocity / 40)
              : 0;
            const requestedStart = Math.min(
              cardDropMotion.maxStartY + (cardDropMotion.velocityEnabled ? 40 : 0),
              cardDropMotion.startY + velocityBoost,
            );
            const startY = Math.min(
              Math.max(cardDropMotion.minStartY, requestedStart),
              availableDrop,
            );
            const rotationRange =
              cardDropMotion.rotationRange +
              (cardDropMotion.velocityEnabled
                ? Math.min(3, velocity / 1000)
                : 0);
            const rotation = seededRotation(cardIndex, rotationRange);
            const image = card.querySelector<HTMLElement>(
              ".product-card__image--primary",
            );
            const highShadow = wrapper.querySelector<HTMLElement>(
              ".product-card__drop-shadow--high",
            );
            const finalShadow = wrapper.querySelector<HTMLElement>(
              ".product-card__drop-shadow--final",
            );

            if (reducedMotion) {
              hasPlayed.add(card);
              gsap.set(card, { opacity: 0 });
              gsap.to(card, {
                opacity: 1,
                duration: 0.25,
                ease: "power1.out",
                onComplete: () => clearCard(card),
              });
              return;
            }

            gsap.set(card, {
              y: -startY,
              rotation,
              scale: 0.94,
              scaleY: 0.94,
              opacity: 0,
              transformOrigin: "50% 50%",
              willChange: "transform, opacity",
            });
            if (image) {
              gsap.set(image, {
                scale: 1.06,
                transformOrigin: "50% 50%",
                willChange: "transform, opacity",
              });
            }
            if (highShadow) gsap.set(highShadow, { opacity: 1 });
            if (finalShadow) gsap.set(finalShadow, { opacity: 0 });

            const timeline = gsap.timeline({
              delay:
                (!hasPlayed.has(card) && initiallyVisible.has(card) ? 0.2 : 0) +
                Math.min(index, 3) * cardDropMotion.stagger,
              onComplete: () => clearCard(card),
            });
            hasPlayed.add(card);
            timeline
              .to(
                card,
                {
                  y: 0,
                  duration: cardDropMotion.fallDuration,
                  ease: "power3.in",
                },
                0,
              )
              .to(card, { opacity: 1, duration: 0.28, ease: "power2.out" }, 0)
              .to(
                card,
                {
                  y: 6,
                  rotation: rotation < 0 ? 1.5 : -1.5,
                  scaleY: 0.985,
                  duration: 0.12,
                  ease: "power2.out",
                },
                cardDropMotion.fallDuration,
              )
              .to(
                card,
                {
                  y: 0,
                  rotation: 0,
                  scale: 1,
                  scaleY: 1,
                  duration: 0.2,
                  ease: "power2.out",
                },
                `+=0`,
              );
            if (image) {
              timeline.to(
                image,
                { scale: 1, duration: 0.92, ease: "power2.out" },
                0,
              );
            }
            if (highShadow) {
              timeline.to(
                highShadow,
                { opacity: 0, duration: 0.92, ease: "power1.out" },
                0,
              );
            }
            if (finalShadow) {
              timeline.to(
                finalShadow,
                { opacity: 0.45, duration: 0.92, ease: "power1.out" },
                0,
              );
            }
            timelines.set(card, timeline);
            timers.set(
              card,
              window.setTimeout(() => clearCard(card), 2500),
            );
          });
      };

      ScrollTrigger.batch(".counting-ring__mobile .product-card", {
        start: "top 85%",
        end: "bottom top",
        interval: 0.1,
        batchMax: 4,
        onEnter: enterCards,
        onEnterBack: enterCards,
      });

      ScrollTrigger.batch(".counting-ring__mobile-stop", {
        start: "top 85%",
        once: true,
        interval: 0.1,
        batchMax: 4,
        onEnter: (sections) => {
          sections.forEach((section) => {
            if (!(section instanceof HTMLElement)) return;
            const title = section.querySelector<HTMLElement>(
              ".counting-ring__mobile-heading h2",
            );
            const number = section.querySelector<HTMLElement>(
              ".counting-ring__mobile-number",
            );
            if (title) {
              gsap.fromTo(
                title,
                { yPercent: 110 },
                {
                  yPercent: 0,
                  duration: 0.5,
                  delay: 0.2,
                  ease: "power3.out",
                  clearProps: "transform",
                },
              );
            }
            if (number) {
              gsap.fromTo(
                number,
                { y: 12, opacity: 0 },
                {
                  y: 0,
                  opacity: 1,
                  duration: 0.4,
                  delay: 0.2,
                  ease: "power2.out",
                  clearProps: "transform,opacity",
                },
              );
            }
          });
        },
      });
    } catch {
      cards.forEach((card) => setFinal(card));
      html.classList.remove("js-motion");
    }

    return () => {
      visibilityObserver?.disconnect();
      timelines.forEach((timeline) => timeline.kill());
      cards.forEach((card) => {
        const timer = timers.get(card);
        if (timer !== undefined) window.clearTimeout(timer);
        gsap.set(card, { clearProps: "transform,opacity" });
        card.style.removeProperty("will-change");
        const image = card.querySelector<HTMLElement>(
          ".product-card__image--primary",
        );
        if (image) {
          gsap.set(image, { clearProps: "transform" });
          image.style.removeProperty("will-change");
        }
      });
      ScrollTrigger.getAll().forEach((trigger) => {
        if (trigger.trigger instanceof Element && root.contains(trigger.trigger)) {
          trigger.kill();
        }
      });
      html.classList.remove("js-motion");
    };
  }, [enabled]);

  return rootRef;
}