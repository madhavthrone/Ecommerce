"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";

type RingVariant = "warm" | "gold";
type PointerPosition = { x: number; y: number };
type ScrollPosition = { value: number };

const BeadRingScene = dynamic(
  () => import("@/components/store/bead-ring-scene"),
  { ssr: false },
);

export function BeadRing3D({
  variant = "warm",
  className = "",
}: {
  variant?: RingVariant;
  className?: string;
}) {
  const elementRef = useRef<HTMLDivElement>(null);
  const pointer = useRef<PointerPosition>({ x: 0, y: 0 });
  const scroll = useRef<ScrollPosition>({ value: 0 });
  const [inView, setInView] = useState(false);
  const [webglAvailable, setWebglAvailable] = useState(false);
  const [motionAllowed, setMotionAllowed] = useState(false);
  const [coarsePointer, setCoarsePointer] = useState(false);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotion = () => setMotionAllowed(!motion.matches);
    updateMotion();
    motion.addEventListener("change", updateMotion);
    return () => motion.removeEventListener("change", updateMotion);
  }, []);

  useEffect(() => {
    const pointerQuery = window.matchMedia("(pointer: coarse)");
    const updatePointer = () => setCoarsePointer(pointerQuery.matches);
    updatePointer();
    pointerQuery.addEventListener("change", updatePointer);
    return () => pointerQuery.removeEventListener("change", updatePointer);
  }, []);

  useEffect(() => {
    const element = elementRef.current;
    if (!element || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      // Start loading and compiling the WebGL scene before it enters the viewport.
      { rootMargin: "1000px 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!inView || !motionAllowed || webglAvailable) return;

    const probe = document.createElement("canvas");
    const context = probe.getContext("webgl2") ?? probe.getContext("webgl");
    if (!context) return;

    context.getExtension("WEBGL_lose_context")?.loseContext();
    const frame = window.requestAnimationFrame(() => setWebglAvailable(true));
    return () => window.cancelAnimationFrame(frame);
  }, [inView, motionAllowed, webglAvailable]);

  useEffect(() => {
    const element = elementRef.current;
    if (!inView || !webglAvailable || !element) return;

    const updateScrollPosition = () => {
      const bounds = element.getBoundingClientRect();
      const distance = window.innerHeight + bounds.height;
      scroll.current.value = Math.max(
        0,
        Math.min(1, (window.innerHeight - bounds.top) / distance),
      );
    };
    updateScrollPosition();
    window.addEventListener("scroll", updateScrollPosition, { passive: true });
    window.addEventListener("resize", updateScrollPosition);
    return () => {
      window.removeEventListener("scroll", updateScrollPosition);
      window.removeEventListener("resize", updateScrollPosition);
    };
  }, [inView, webglAvailable]);

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || coarsePointer || !motionAllowed) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    pointer.current.x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
    pointer.current.y = -(((event.clientY - bounds.top) / bounds.height) * 2 - 1);
  }

  function resetPointer() {
    pointer.current.x = 0;
    pointer.current.y = 0;
  }

  const showScene = inView && webglAvailable && motionAllowed;
  return (
    <div
      aria-hidden="true"
      className={`home-orbit-art home-orbit-art--3d${variant === "gold" ? " home-orbit-art--gold" : ""} ${className}`}
      onPointerLeave={resetPointer}
      onPointerMove={handlePointerMove}
      ref={elementRef}
    >
      {showScene ? (
        <BeadRingScene
          coarsePointer={coarsePointer}
          pointer={pointer}
          scroll={scroll}
          variant={variant}
        />
      ) : (
        <BeadRingFallback variant={variant} />
      )}
    </div>
  );
}

function BeadRingFallback({ variant }: { variant: RingVariant }) {
  return (
    <>
      <svg aria-hidden="true" className="home-orbit-fallback" fill="none" viewBox="0 0 280 280">
        <circle className="home-orbit-art__guide" cx="140" cy="140" r="104" />
        <g className="home-orbit-art__beads">
          <circle cx="140" cy="30" r="10" />
          <circle cx="181" cy="38" r="8" />
          <circle cx="215" cy="65" r="9" />
          <circle cx="239" cy="103" r="7" />
          <circle cx="250" cy="145" r="10" />
          <circle cx="235" cy="188" r="8" />
          <circle cx="207" cy="220" r="9" />
          <circle cx="170" cy="241" r="7" />
          <circle cx="128" cy="249" r="10" />
          <circle cx="88" cy="234" r="8" />
          <circle cx="55" cy="206" r="9" />
          <circle cx="37" cy="167" r="7" />
          <circle cx="30" cy="126" r="10" />
          <circle cx="45" cy="86" r="8" />
          <circle cx="72" cy="54" r="9" />
          <circle cx="105" cy="37" r="7" />
        </g>
        <circle className="home-orbit-art__center" cx="140" cy="140" r="3" />
        <path className="home-orbit-art__tail" d="M140 245v16m0 0-13 13m13-13 13 13" />
      </svg>
      <span className="home-orbit-art__spark home-orbit-art__spark--one" />
      <span className="home-orbit-art__spark home-orbit-art__spark--two" />
      <span className="sr-only">
        {variant === "gold" ? "Golden mala illustration" : "Warm-toned mala illustration"}
      </span>
    </>
  );
}
