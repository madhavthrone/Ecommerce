import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const repoRoot = path.resolve(import.meta.dirname, "..");

test("product quick edit saves category and tags through the validated admin API", async () => {
  const manager = await readFile(
    path.join(repoRoot, "components", "admin", "product-list.tsx"),
    "utf8",
  );
  const route = await readFile(
    path.join(repoRoot, "app", "api", "admin", "products", "[id]", "route.ts"),
    "utf8",
  );

  assert.match(manager, /<ProductTagsField/);
  assert.match(manager, /<span>Category<\/span>/);
  assert.match(manager, /categoryId: quickValues\.categoryId/);
  assert.match(manager, /tags: quickValues\.tags/);
  assert.match(route, /productUpdateSchema\.safeParse\(body\)/);
  assert.match(route, /const remainsActive = parsed\.data\.isActive \?\? current\.isActive/);
  assert.match(route, /where: \{ id: nextCategoryId, isActive: true \}/);
});
