"use client";

import { useCallback, useEffect, useRef } from "react";
import type { PointerEvent } from "react";
import { prefersReducedMotion } from "@/components/store/motion-config";

export function useCardTilt() {
  const cardRef = useRef<HTMLElement | null>(null);
  const frameRef = useRef<number | null>(null);
  const targetXRef = useRef(0);
  const targetYRef = useRef(0);
  const currentXRef = useRef(0);
  const currentYRef = useRef(0);

  const startTiltAnimation = useCallback(() => {
    if (frameRef.current !== null) return;

    const animate = () => {
      const card = cardRef.current;
      if (!card) {
        frameRef.current = null;
        return;
      }

      currentXRef.current += (targetXRef.current - currentXRef.current) * 0.16;
      currentYRef.current += (targetYRef.current - currentYRef.current) * 0.16;

      if (
        Math.abs(targetXRef.current - currentXRef.current) < 0.02 &&
        Math.abs(targetYRef.current - currentYRef.current) < 0.02
      ) {
        currentXRef.current = targetXRef.current;
        currentYRef.current = targetYRef.current;
      }

      card.style.setProperty(
        "--card-tilt-x",
        `${currentXRef.current.toFixed(3)}deg`,
      );
      card.style.setProperty(
        "--card-tilt-y",
        `${currentYRef.current.toFixed(3)}deg`,
      );

      if (
        currentXRef.current === targetXRef.current &&
        currentYRef.current === targetYRef.current
      ) {
        if (currentXRef.current === 0 && currentYRef.current === 0) {
          card.style.removeProperty("--card-tilt-x");
          card.style.removeProperty("--card-tilt-y");
        }
        frameRef.current = null;
        return;
      }

      frameRef.current = window.requestAnimationFrame(animate);
    };

    frameRef.current = window.requestAnimationFrame(animate);
  }, []);

  useEffect(
    () => () => {
      if (frameRef.current !== null) {
        window.cancelAnimationFrame(frameRef.current);
      }
    },
    [],
  );

  const onPointerMove = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (event.pointerType !== "mouse" || prefersReducedMotion()) return;

      const card = event.currentTarget.closest<HTMLElement>(".product-card");
      const bounds = event.currentTarget.getBoundingClientRect();
      if (!card || !bounds.width || !bounds.height) return;

      cardRef.current = card;
      const horizontal = (event.clientX - bounds.left) / bounds.width - 0.5;
      const vertical = (event.clientY - bounds.top) / bounds.height - 0.5;
      targetXRef.current = vertical * -4;
      targetYRef.current = horizontal * 5;
      startTiltAnimation();
    },
    [startTiltAnimation],
  );

  const resetTilt = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      cardRef.current =
        event.currentTarget.closest<HTMLElement>(".product-card") ??
        cardRef.current;
      targetXRef.current = 0;
      targetYRef.current = 0;
      startTiltAnimation();
    },
    [startTiltAnimation],
  );

  return { onPointerMove, onPointerLeave: resetTilt, onPointerCancel: resetTilt };
}
