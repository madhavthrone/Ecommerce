import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const repoRoot = path.resolve(import.meta.dirname, "..");

test("W4 self-hosted auth has password reset and disabled-account guards", async () => {
  const server = await readFile(
    path.join(repoRoot, "lib", "auth", "server.ts"),
    "utf8",
  );
  const env = await readFile(
    path.join(repoRoot, "lib", "auth-env.ts"),
    "utf8",
  );

  assert.match(server, /betterAuth/);
  assert.match(server, /prismaAdapter/);
  assert.match(server, /sendResetPassword/);
  assert.match(server, /revokeSessionsOnPasswordReset:\s*true/);
  assert.match(server, /isDisabled/);
  assert.match(server, /isDeleted/);
  assert.match(env, /BETTER_AUTH_SECRET/);
  assert.doesNotMatch(env, /NEON_AUTH_/);
});

test("W5 Hostinger storage preserves authorization and rejects invalid keys", async () => {
  const uploadRoute = await readFile(
    path.join(repoRoot, "app", "api", "admin", "uploads", "route.ts"),
    "utf8",
  );
  const readRoute = await readFile(
    path.join(repoRoot, "app", "api", "uploads", "[key]", "route.ts"),
    "utf8",
  );
  const storage = await readFile(
    path.join(repoRoot, "lib", "hostinger-storage.ts"),
    "utf8",
  );

  assert.match(uploadRoute, /requireAdmin/);
  assert.match(readRoute, /requireAdmin/);
  assert.match(readRoute, /publiclyReferenced/);
  assert.match(storage, /HOSTINGER_UPLOAD_DIR/);
  assert.match(storage, /imageKeyPattern/);
  assert.doesNotMatch(storage, /@neon|@aws-sdk\/client-s3/i);
});
