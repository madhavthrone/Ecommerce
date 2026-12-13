import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const repoRoot = path.resolve(import.meta.dirname, "..");

test("admin customer promotion requires password re-verification and an eligible account", async () => {
  const route = await readFile(
    path.join(
      repoRoot,
      "app",
      "api",
      "admin",
      "users",
      "[id]",
      "promote",
      "route.ts",
    ),
    "utf8",
  );
  const manager = await readFile(
    path.join(repoRoot, "components", "admin", "admin-user-manager.tsx"),
    "utf8",
  );

  assert.match(route, /requireSameOrigin\(request\)/);
  assert.match(route, /requireAdmin\(request\.headers\)/);
  assert.match(route, /api\.verifyPassword/);
  assert.match(route, /emailVerified:\s*true/);
  assert.match(route, /isDisabled:\s*false/);
  assert.match(route, /role:\s*"admin"/);
  assert.match(route, /recordAdminAudit/);
  assert.match(manager, /autoComplete="current-password"/);
  assert.match(manager, /type="password"/);
  assert.match(manager, /<details className="admin-user-actions-menu">/);
  assert.match(manager, /aria-label=\{`Manage \$\{user\.name\}`\}/);
  assert.match(manager, /Promote to admin/);
  assert.match(manager, /Send verification/);
  assert.match(manager, /Delete customer/);
});
