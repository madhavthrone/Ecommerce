export const countingRingMotion = {
  scroll: {
    scrub: 0.6,
    snapDurationMin: 0.18,
    snapDurationMax: 0.5,
    snapEase: "power2.out",
  },
  transition: {
    step: 1.4,
    fold: 0.42,
    foldStagger: 0.06,
    titleOut: 0.32,
    ringOvershoot: 0.78,
    ringSettle: 0.22,
    fanIn: 0.58,
    fanStagger: 0.06,
    titleIn: 0.48,
    counterTick: 0.28,
  },
  easing: {
    fold: "power3.in",
    titleOut: "power2.in",
    ring: "power3.inOut",
    ringSettle: "power2.out",
    fanIn: "expo.out",
    titleIn: "expo.out",
    counterTick: "power2.out",
  },
} as const;

export const cardDropMotion = {
  startY: 420,
  minStartY: 300,
  maxStartY: 520,
  rotationRange: 13,
  fallDuration: 1.05,
  stagger: 0.1,
  velocityEnabled: false,
} as const;

export const checkoutMotion = {
  stepTransitionMs: 400,
  receiptLineStaggerMs: 70,
  confirmationRingMs: 900,
} as const;

export const reelsMotion = {
  snapDuration: 0.65,
  snapEase: "power3.out",
  introDuration: 1.2,
  introEase: "expo.out",
  embedDelayMs: 400,
  embedTimeoutMs: 8000,
  wheelDebounceMs: 450,
  autoAdvanceMs: 6000,
  radiusGap: 16,
  pointerTiltDegrees: 3,
  dragThresholdPx: 42,
  dragInertiaThreshold: 0.5,
} as const;

export function getMotionDuration(
  token:
    | "--motion-carousel-cycle"
    | "--motion-carousel-inertia"
    | "--motion-counter-duration",
  fallback: number,
) {
  if (typeof window === "undefined") return fallback;

  const value = getComputedStyle(document.documentElement)
    .getPropertyValue(token)
    .trim();
  const match = value.match(/^([\d.]+)\s*(ms|s)$/i);
  if (!match) return fallback;

  const duration = Number.parseFloat(match[1]);
  return match[2].toLowerCase() === "s" ? duration * 1000 : duration;
}

export function getMotionNumber(
  token:
    | "--motion-bead-rotation-speed"
    | "--motion-bead-scroll-spin"
    | "--motion-bead-pointer-tilt",
  fallback: number,
) {
  if (typeof window === "undefined") return fallback;

  const value = Number.parseFloat(
    getComputedStyle(document.documentElement).getPropertyValue(token).trim(),
  );
  return Number.isFinite(value) ? value : fallback;
}

export function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}
