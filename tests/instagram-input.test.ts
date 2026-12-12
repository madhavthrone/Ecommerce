import assert from "node:assert/strict";
import test from "node:test";
import { parseInstagramInput } from "../lib/instagram-input.ts";

test("parses canonical reel, reels, post, tv and embed links", () => {
  for (const path of ["reel", "reels", "p", "tv"]) {
    const result = parseInstagramInput(`https://www.instagram.com/${path}/AbC_12345/?igsh=abc`);
    assert.equal(result.shortcode, "AbC_12345");
    assert.equal(result.url, "https://www.instagram.com/reel/AbC_12345/");
  }
  assert.equal(parseInstagramInput('<blockquote class="instagram-media" data-instgrm-permalink="https://www.instagram.com/reel/AbC_12345/"></blockquote>').shortcode, "AbC_12345");
  assert.equal(parseInstagramInput('<iframe src="https://www.instagram.com/p/AbC_12345/embed"></iframe>').shortcode, "AbC_12345");
  assert.equal(parseInstagramInput("instagram.com/reel/AbC_12345/").shortcode, "AbC_12345");
});

test("rejects non-Instagram hosts, malformed codes, and script payloads", () => {
  for (const value of [
    "https://instagram.com.evil.test/reel/AbC_12345/",
    "https://example.com/reel/AbC_12345/",
    "https://instagram.com/reel/abc/",
    '<script>alert(1)</script><blockquote data-instgrm-permalink="https://instagram.com/reel/AbC_12345/"></blockquote>',
    '<div><blockquote data-instgrm-permalink="https://instagram.com/reel/AbC_12345/"></blockquote></div>',
    "garbage",
  ]) assert.throws(() => parseInstagramInput(value));
});
