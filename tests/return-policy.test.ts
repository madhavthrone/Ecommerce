import assert from "node:assert/strict";
import test from "node:test";
import {
  DAMAGE_RETURN_REASONS,
  DAMAGE_RETURN_WINDOW_MS,
  isDamageReturnReason,
  isWithinDamageReturnWindow,
} from "../lib/return-policy.ts";

test("damage returns allow only damaged and defective reasons", () => {
  assert.deepEqual(DAMAGE_RETURN_REASONS, ["Damaged", "Defective"]);
  assert.equal(isDamageReturnReason("Damaged"), true);
  assert.equal(isDamageReturnReason("Defective"), true);
  assert.equal(isDamageReturnReason("Changed my mind"), false);
});

test("damage return window is 72 hours from delivery, including the deadline", () => {
  const deliveredAt = new Date("2026-12-01T10:00:00.000Z");
  const deadline = deliveredAt.getTime() + DAMAGE_RETURN_WINDOW_MS;

  assert.equal(isWithinDamageReturnWindow(deliveredAt, deliveredAt.getTime()), true);
  assert.equal(isWithinDamageReturnWindow(deliveredAt, deadline), true);
  assert.equal(isWithinDamageReturnWindow(deliveredAt, deadline + 1), false);
  assert.equal(isWithinDamageReturnWindow(deliveredAt, deliveredAt.getTime() - 1), false);
  assert.equal(isWithinDamageReturnWindow(null, deadline), false);
});
