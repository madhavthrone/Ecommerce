import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const repoRoot = path.resolve(import.meta.dirname, "..");

test("admin review tabs list all moderation states and guard permanent deletion", async () => {
  const listRoute = await readFile(
    path.join(repoRoot, "app", "api", "admin", "reviews", "route.ts"),
    "utf8",
  );
  const mutationRoute = await readFile(
    path.join(repoRoot, "app", "api", "admin", "reviews", "[id]", "route.ts"),
    "utf8",
  );
  const manager = await readFile(
    path.join(repoRoot, "components", "admin", "review-manager.tsx"),
    "utf8",
  );

  assert.match(listRoute, /"pending", "approved", "rejected", "all"/);
  assert.match(listRoute, /parsedStatus\.data === "all" \? \{\} :/);
  assert.match(manager, /Review requests/);
  assert.match(manager, /All reviews/);
  assert.match(manager, /window\.confirm/);
  assert.match(manager, /method: "DELETE"/);

  const deleteHandler = mutationRoute.slice(
    mutationRoute.indexOf("export async function DELETE"),
  );
  const sameOriginGuard = deleteHandler.indexOf("requireSameOrigin(request)");
  const adminGuard = deleteHandler.indexOf("requireAdmin(request.headers)");
  const rateLimit = deleteHandler.indexOf("consumeRateLimit");
  const deletion = deleteHandler.indexOf("productReview.deleteMany");
  assert.ok(
    sameOriginGuard >= 0 &&
      sameOriginGuard < adminGuard &&
      adminGuard < rateLimit &&
      rateLimit < deletion,
  );
  assert.match(deleteHandler, /recordAdminAudit/);
});
