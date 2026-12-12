import assert from "node:assert/strict";
import test from "node:test";
import { getVisibleReelOffsets } from "../lib/reel-window.ts";

test("reel window shows each reel once for short lists", () => {
  assert.deepEqual(getVisibleReelOffsets(0), []);
  assert.deepEqual(getVisibleReelOffsets(1), [0]);
  assert.deepEqual(getVisibleReelOffsets(2), [-1, 0]);
  assert.deepEqual(getVisibleReelOffsets(3), [-1, 0, 1]);
});

test("reel window includes every reel for large lists", () => {
  assert.equal(getVisibleReelOffsets(20).length, 20);
  assert.deepEqual(getVisibleReelOffsets(20).slice(0, 2), [-10, -9]);
  assert.deepEqual(getVisibleReelOffsets(20).slice(-2), [8, 9]);
});
