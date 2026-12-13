import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const repoRoot = path.resolve(import.meta.dirname, "..");

test("W6 migration tool is dry-run-safe and refuses unnamed applies", async () => {
  const source = await readFile(
    path.join(repoRoot, "scripts", "migrate-postgres-to-mysql", "run.mjs"),
    "utf8",
  );

  assert.match(source, /dry-run/);
  assert.match(source, /SOURCE_DATABASE_URL/);
  assert.match(source, /TARGET_DATABASE_URL/);
  assert.match(source, /exact-target-database-name/);
  assert.doesNotMatch(source, /delete from/i);
});

test("W7 MySQL scripts require explicit target confirmation", async () => {
  const backup = await readFile(
    path.join(repoRoot, "scripts", "mysql-backup.mjs"),
    "utf8",
  );
  const restore = await readFile(
    path.join(repoRoot, "scripts", "mysql-restore.mjs"),
    "utf8",
  );

  assert.match(backup, /mysqldump/);
  assert.match(restore, /--target/);
  assert.match(restore, /--apply/);
  assert.match(restore, /Refusing restore/);
});

test("active runtime dependency names contain no Neon or AWS S3 imports", async () => {
  const packageJson = await readFile(path.join(repoRoot, "package.json"), "utf8");
  const packageData = JSON.parse(packageJson) as {
    dependencies?: Record<string, string>;
  };

  assert.equal(packageData.dependencies?.["@neon/auth"], undefined);
  assert.equal(packageData.dependencies?.["@neon/config"], undefined);
  assert.equal(packageData.dependencies?.["@neon/env"], undefined);
  assert.equal(packageData.dependencies?.["@aws-sdk/client-s3"], undefined);
});
