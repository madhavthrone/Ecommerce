export const DAMAGE_RETURN_REASONS = ["Damaged", "Defective"] as const;
export const DAMAGE_RETURN_WINDOW_MS = 72 * 60 * 60 * 1000;

export type DamageReturnReason = (typeof DAMAGE_RETURN_REASONS)[number];

export function isDamageReturnReason(
  reason: string,
): reason is DamageReturnReason {
  return DAMAGE_RETURN_REASONS.some((allowedReason) => allowedReason === reason);
}

export function isWithinDamageReturnWindow(
  deliveredAt: Date | null,
  now = Date.now(),
) {
  if (!deliveredAt || !Number.isFinite(deliveredAt.getTime())) return false;
  const deliveredAtMs = deliveredAt.getTime();
  return now >= deliveredAtMs && now <= deliveredAtMs + DAMAGE_RETURN_WINDOW_MS;
}
