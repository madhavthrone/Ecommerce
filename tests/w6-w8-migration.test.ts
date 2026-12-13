import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const repoRoot = path.resolve(import.meta.dirname, "..");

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
