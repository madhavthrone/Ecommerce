"use client";

import { useCallback, useRef } from "react";
import type { PointerEvent, SyntheticEvent } from "react";
import {
  getMotionDuration,
  prefersReducedMotion,
} from "@/components/store/motion-config";

type DragState = {
  pointerId: number;
  startX: number;
  startScrollLeft: number;
  previousX: number;
  previousTime: number;
  velocity: number;
  moved: boolean;
};

export function useInertialDrag() {
  const drag = useRef<DragState | null>(null);
  const suppressClick = useRef(false);

  const onPointerDown = useCallback((event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" || event.button !== 0 || !event.isPrimary) {
      return;
    }

    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startScrollLeft: event.currentTarget.scrollLeft,
      previousX: event.clientX,
      previousTime: performance.now(),
      velocity: 0,
      moved: false,
    };
  }, []);

  const onPointerMove = useCallback((event: PointerEvent<HTMLDivElement>) => {
    const currentDrag = drag.current;
    if (!currentDrag || currentDrag.pointerId !== event.pointerId) return;

    const distance = event.clientX - currentDrag.startX;
    if (!currentDrag.moved && Math.abs(distance) < 5) return;

    if (!currentDrag.moved) {
      currentDrag.moved = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      event.currentTarget.classList.add("is-dragging");
    }

    const now = performance.now();
    const elapsed = Math.max(now - currentDrag.previousTime, 1);
    currentDrag.velocity = -(event.clientX - currentDrag.previousX) / elapsed;
    currentDrag.previousX = event.clientX;
    currentDrag.previousTime = now;
    event.currentTarget.scrollLeft = currentDrag.startScrollLeft - distance;
    event.preventDefault();
  }, []);

  const finishDrag = useCallback((event: PointerEvent<HTMLDivElement>) => {
    const currentDrag = drag.current;
    if (!currentDrag || currentDrag.pointerId !== event.pointerId) return;

    drag.current = null;
    event.currentTarget.classList.remove("is-dragging");
    if (!currentDrag.moved) return;

    suppressClick.current = true;
    const maximum = event.currentTarget.scrollWidth - event.currentTarget.clientWidth;
    const target = Math.max(
      0,
      Math.min(
        maximum,
        event.currentTarget.scrollLeft +
          currentDrag.velocity * getMotionDuration("--motion-carousel-inertia", 220),
      ),
    );
    event.currentTarget.scrollTo({
      left: target,
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
    window.setTimeout(() => {
      suppressClick.current = false;
    }, 0);
  }, []);

  const onClickCapture = useCallback((event: SyntheticEvent<HTMLDivElement>) => {
    if (!suppressClick.current) return;
    event.preventDefault();
    event.stopPropagation();
    suppressClick.current = false;
  }, []);

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: finishDrag,
    onPointerCancel: finishDrag,
    onClickCapture,
  };
}
