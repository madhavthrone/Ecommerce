import assert from "node:assert/strict";
import test from "node:test";
import { trackingUrlSchema } from "../lib/order-validation.ts";

test("tracking URLs are trimmed and HTTPS links are accepted", () => {
  const result = trackingUrlSchema.safeParse(
    "  https://carrier.example/track/ORDER-123  ",
  );

  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(result.data, "https://carrier.example/track/ORDER-123");
  }
});

test("tracking URL can be cleared with an empty value", () => {
  assert.equal(trackingUrlSchema.parse("   "), "");
});

test("tracking URLs reject insecure, relative, credentialed, and oversized values", () => {
  for (const value of [
    "http://carrier.example/track/123",
    "javascript:alert(1)",
    "/track/123",
    "https://user:pass@carrier.example/track/123",
    `https://carrier.example/${"x".repeat(2048)}`,
  ]) {
    assert.equal(trackingUrlSchema.safeParse(value).success, false, value);
  }
});
