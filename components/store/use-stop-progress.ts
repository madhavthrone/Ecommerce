"use client";

import { useLayoutEffect, type RefObject } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { ScrollTrigger as ScrollTriggerInstance } from "gsap/ScrollTrigger";
import { countingRingMotion } from "@/components/store/motion-config";

type UseStopProgressOptions = {
  stageRef: RefObject<HTMLDivElement | null>;
  ringRef: RefObject<SVGGElement | null>;
  threadRef: RefObject<SVGPathElement | null>;
  counterRef: RefObject<HTMLOutputElement | null>;
  panelRefs: RefObject<Array<HTMLDivElement | null>>;
  copyRefs: RefObject<Array<HTMLDivElement | null>>;
  scrollTriggerRef: RefObject<ScrollTriggerInstance | null>;
  enabled: boolean;
  stopCount: number;
  onStopChange: (stop: number) => void;
};

export function useStopProgress({
  stageRef,
  ringRef,
  threadRef,
  counterRef,
  panelRefs,
  copyRefs,
  scrollTriggerRef,
  enabled,
  stopCount,
  onStopChange,
}: UseStopProgressOptions) {
  useLayoutEffect(() => {
    const stage = stageRef.current;
    const ring = ringRef.current;
    const thread = threadRef.current;
    if (
      !stage ||
      !ring ||
      !thread ||
      !enabled ||
      stopCount < 2 ||
      window.matchMedia("(max-width: 1100px)").matches ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    gsap.registerPlugin(ScrollTrigger);
    let previousStop = -1;
    const root = stage.closest<HTMLElement>(".counting-ring");
    const context = gsap.context(() => {
      const pathLength = thread.getTotalLength();
      gsap.set(thread, {
        strokeDasharray: pathLength,
        strokeDashoffset: pathLength,
      });

      const panels = panelRefs.current;
      const copies = copyRefs.current;
      const titles = copies.map((copy) =>
        copy?.querySelector<HTMLElement>(".collection-stop__title") ?? null,
      );
      const focus = stage.querySelector<HTMLElement>(".counting-ring__focus");
      const stopDegrees = 360 / stopCount;
      const stepDuration = countingRingMotion.transition.step;
      const firstTransitionStart = 0.4;
      gsap.set(ring, { svgOrigin: "300 300" });
      const getOrigin = (element: HTMLElement) => {
        const elementRect = element.getBoundingClientRect();
        const focusRect = focus?.getBoundingClientRect();
        return focusRect
          ? {
              x: focusRect.left + focusRect.width / 2 - (elementRect.left + elementRect.width / 2),
              y: focusRect.top + focusRect.height / 2 - (elementRect.top + elementRect.height / 2),
            }
          : { x: -window.innerWidth * 0.3, y: 0 };
      };

      panels.forEach((panel, index) => {
        if (!panel) return;
        const cards = Array.from(
          panel.querySelectorAll<HTMLElement>(".product-fan__item"),
        );
        if (index === 0) {
          gsap.set(panel, { autoAlpha: 1 });
          cards.forEach((card, cardIndex) => {
            const settleX = cardIndex % 2 ? 5 : -5;
            const settleY = cardIndex % 3 === 0 ? 4 : -3;
            const settleRotation = cardIndex % 2 ? 4.5 : -4.5;
            gsap.set(card, {
              autoAlpha: 1,
              scale: 1,
              x: settleX,
              y: settleY,
              rotation: settleRotation,
            });
          });
          gsap.fromTo(
            cards,
            {
              autoAlpha: 0,
              scale: 0.94,
              x: (cardIndex) => (cardIndex % 2 ? 24 : -24),
              y: (cardIndex) => -Math.max(320, window.innerHeight * 0.55) - cardIndex * 34,
              rotation: (cardIndex) => (cardIndex % 2 ? -14 : 14),
            },
            {
              autoAlpha: 1,
              scale: 1,
              x: (cardIndex) => (cardIndex % 2 ? 5 : -5),
              y: (cardIndex) => (cardIndex % 3 === 0 ? 4 : -3),
              rotation: (cardIndex) => (cardIndex % 2 ? 4.5 : -4.5),
              duration: 0.82,
              stagger: 0.09,
              ease: "back.out(1.25)",
            },
          );
          gsap.set(copies[index], { autoAlpha: 1, y: 0 });
          gsap.set(titles[index], { yPercent: 0 });
        } else {
          gsap.set(panel, { autoAlpha: 1 });
          cards.forEach((card) =>
            gsap.set(card, {
              autoAlpha: 0,
              scale: 0.2,
              ...getOrigin(card),
            }),
          );
          gsap.set(copies[index], { autoAlpha: 0, y: 18 });
          gsap.set(titles[index], { yPercent: 110 });
        }
      });

      const timeline = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: stage,
          start: "top top",
          end: () => `+=${window.innerHeight * stopCount}`,
          pin: true,
          scrub: countingRingMotion.scroll.scrub,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          snap: {
            snapTo: "labels",
            inertia: false,
            duration: {
              min: countingRingMotion.scroll.snapDurationMin,
              max: countingRingMotion.scroll.snapDurationMax,
            },
            ease: countingRingMotion.scroll.snapEase,
          },
          onUpdate: (trigger) => {
            const progress = trigger.progress;
            const currentTime = progress * (trigger.animation?.duration() ?? 0);
            let activeStop = 0;
            for (let index = 1; index < stopCount; index += 1) {
              const previousLabel = timeline.labels[`collection-${index - 1}`] ?? 0;
              const currentLabel = timeline.labels[`collection-${index}`] ?? previousLabel;
              if (currentTime >= (previousLabel + currentLabel) / 2) {
                activeStop = index;
              }
            }
            if (counterRef.current) {
              counterRef.current.textContent = `${String(activeStop + 1).padStart(2, "0")} / ${String(stopCount).padStart(2, "0")}`;
            }
            gsap.set(thread, { strokeDashoffset: pathLength * (1 - progress) });
            if (previousStop !== activeStop) {
              previousStop = activeStop;
              if (counterRef.current) {
                gsap.fromTo(
                  counterRef.current,
                  { scale: 1.15 },
                  {
                    scale: 1,
                    duration: countingRingMotion.transition.counterTick,
                    ease: countingRingMotion.easing.counterTick,
                    overwrite: true,
                  },
                );
              }
              onStopChange(activeStop);
            }
          },
        },
      });
      timeline.addLabel("collection-0", 0);
      let lastTransitionDuration = 0;
      for (let index = 1; index < stopCount; index += 1) {
        const start = firstTransitionStart + (index - 1) * stepDuration;
        const outgoing = panels[index - 1];
        const incoming = panels[index];
        const outgoingCards = outgoing
          ? Array.from(outgoing.querySelectorAll<HTMLElement>(".product-fan__item"))
          : [];
        const incomingCards = incoming
          ? Array.from(incoming.querySelectorAll<HTMLElement>(".product-fan__item"))
          : [];

        if (outgoing) {
          const origins = outgoingCards.map(getOrigin);
          timeline.to(
            outgoingCards,
            {
              autoAlpha: 0,
              scale: 0.2,
              x: (cardIndex) => origins[cardIndex]?.x ?? -window.innerWidth * 0.3,
              y: (cardIndex) => origins[cardIndex]?.y ?? 0,
              rotation: (cardIndex) => (cardIndex % 2 ? 10 : -10),
              duration: countingRingMotion.transition.fold,
              stagger: {
                each: countingRingMotion.transition.foldStagger,
                from: "end",
              },
              ease: countingRingMotion.easing.fold,
            },
            start,
          );
          timeline.to(
            copies[index - 1],
            {
              autoAlpha: 0,
              y: -14,
              duration: countingRingMotion.transition.titleOut,
              ease: countingRingMotion.easing.titleOut,
            },
            start + 0.12,
          );
          timeline.to(
            titles[index - 1],
            {
              yPercent: -110,
              duration: countingRingMotion.transition.titleOut,
              ease: countingRingMotion.easing.titleOut,
            },
            start + 0.08,
          );
        }

        timeline.to(
          ring,
          {
            rotation: stopDegrees * index + 3,
            duration: countingRingMotion.transition.ringOvershoot,
            ease: countingRingMotion.easing.ring,
          },
          start + 0.06,
        );
        timeline.to(
          ring,
          {
            rotation: stopDegrees * index,
            duration: countingRingMotion.transition.ringSettle,
            ease: countingRingMotion.easing.ringSettle,
          },
          start +
            countingRingMotion.transition.ringOvershoot,
        );

        if (incoming) {
          const staggeredFanDuration =
            countingRingMotion.transition.fanIn +
            Math.max(0, incomingCards.length - 1) *
              countingRingMotion.transition.fanStagger;
          const settledAt =
            start +
            0.48 +
            Math.max(staggeredFanDuration, countingRingMotion.transition.titleIn);
          timeline.fromTo(
            incomingCards,
            {
              autoAlpha: 0,
              scale: 0.94,
              x: (cardIndex) => (cardIndex % 2 ? 24 : -24),
              y: (cardIndex) => -Math.max(320, window.innerHeight * 0.48) - cardIndex * 30,
              rotation: (cardIndex) => (cardIndex % 2 ? -14 : 14),
            },
            {
              autoAlpha: 1,
              scale: 1,
              x: (cardIndex) => (cardIndex % 2 ? 5 : -5),
              y: (cardIndex) => (cardIndex % 3 === 0 ? 4 : -3),
              rotation: (cardIndex) => (cardIndex % 2 ? 4.5 : -4.5),
              duration: countingRingMotion.transition.fanIn,
              stagger: countingRingMotion.transition.fanStagger,
              ease: countingRingMotion.easing.fanIn,
            },
            start + 0.48,
          );
          timeline.fromTo(
            copies[index],
            { autoAlpha: 0, y: 18 },
            {
              autoAlpha: 1,
              y: 0,
              duration: countingRingMotion.transition.titleIn,
              ease: countingRingMotion.easing.titleIn,
            },
            start + 0.48,
          );
          timeline.fromTo(
            titles[index],
            { yPercent: 110 },
            {
              yPercent: 0,
              duration: countingRingMotion.transition.titleIn,
              ease: countingRingMotion.easing.titleIn,
            },
            start + 0.48,
          );
          timeline.addLabel(`collection-${index}`, settledAt);
          lastTransitionDuration = settledAt - start;
        }
      }

      timeline.to({}, { duration: Math.max(0, stepDuration - lastTransitionDuration) });

      scrollTriggerRef.current = timeline.scrollTrigger ?? null;
      root?.setAttribute("data-enhanced", "true");
      ScrollTrigger.refresh();
    }, stage);

    const onResize = () => ScrollTrigger.refresh();
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      context.revert();
      scrollTriggerRef.current = null;
      root?.removeAttribute("data-enhanced");
    };
  }, [
    copyRefs,
    counterRef,
    onStopChange,
    panelRefs,
    ringRef,
    scrollTriggerRef,
    enabled,
    stageRef,
    stopCount,
    threadRef,
  ]);
}
