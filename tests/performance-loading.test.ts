import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const repoRoot = path.resolve(import.meta.dirname, "..");

test("global smooth-scroll libraries load after hydration and respect reduced motion", async () => {
  const provider = await readFile(
    path.join(repoRoot, "components", "store", "smooth-scroll-provider.tsx"),
    "utf8",
  );

  assert.match(provider, /prefers-reduced-motion:\s*reduce/);
  assert.match(provider, /import\("lenis"\)/);
  assert.match(provider, /import\("gsap"\)/);
  assert.match(provider, /import\("gsap\/ScrollTrigger"\)/);
  assert.doesNotMatch(provider, /^import (?:Lenis|\{ gsap \}|\{ ScrollTrigger \}) from/m);
});
