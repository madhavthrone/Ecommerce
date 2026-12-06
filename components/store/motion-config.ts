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
