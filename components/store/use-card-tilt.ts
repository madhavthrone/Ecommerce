"use client";

import { useCallback } from "react";
import type { PointerEvent } from "react";
import { prefersReducedMotion } from "@/components/store/motion-config";

export function useCardTilt() {
  const onPointerMove = useCallback((event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" || prefersReducedMotion()) return;

    const card = event.currentTarget.closest<HTMLElement>(".product-card");
    const bounds = event.currentTarget.getBoundingClientRect();
    if (!card || !bounds.width || !bounds.height) return;

    const horizontal = (event.clientX - bounds.left) / bounds.width - 0.5;
    const vertical = (event.clientY - bounds.top) / bounds.height - 0.5;
    card.style.setProperty("--card-tilt-x", `${vertical * -4}deg`);
    card.style.setProperty("--card-tilt-y", `${horizontal * 5}deg`);
  }, []);

  const resetTilt = useCallback((event: PointerEvent<HTMLDivElement>) => {
    const card = event.currentTarget.closest<HTMLElement>(".product-card");
    card?.style.removeProperty("--card-tilt-x");
    card?.style.removeProperty("--card-tilt-y");
  }, []);

  return { onPointerMove, onPointerLeave: resetTilt, onPointerCancel: resetTilt };
}
