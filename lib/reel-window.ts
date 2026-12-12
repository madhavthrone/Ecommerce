/** Return one centered position for every reel, without repeating short lists. */
export function getVisibleReelOffsets(reelCount: number) {
  const count = Math.max(0, Math.floor(reelCount));
  const firstOffset = -Math.floor(count / 2);
  return Array.from({ length: count }, (_, index) => firstOffset + index);
}
