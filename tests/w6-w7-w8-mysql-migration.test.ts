import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { mkdtemp, mkdir, rm, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

test("W6 migration tool defaults to dry-run and refuses unnamed targets", () => {
  const result = spawnSync(
    process.execPath,
    ["scripts/migrate-postgres-to-mysql/run.mjs", "dry-run"],
    {
      cwd: process.cwd(),
      encoding: "utf8",
    },
  );

  assert.equal(result.status, 0);
  assert.match(result.stdout, /Dry run only/);
  assert.match(result.stdout, /missing\/invalid/);
  assert.doesNotMatch(result.stdout, /password|postgresql:\/\/|mysql:\/\//i);
});

test("W6 apply is target-confirmed and production-disabled", async () => {
  const source = await readFile(
    "scripts/migrate-postgres-to-mysql/run.mjs",
    "utf8",
  );

  assert.match(source, /--confirm-target/);
  assert.match(source, /--enable-production/);
  assert.match(source, /Production apply is disabled/);
  assert.match(source, /ON DUPLICATE KEY UPDATE/);
  assert.match(source, /image-manifest\.json/);
  assert.match(source, /urlSha256/);
  assert.doesNotMatch(source, /SOURCE_DATABASE_URL.*console|TARGET_DATABASE_URL.*console/i);
});

test("W7 has separate MySQL backup and restore scripts", async () => {
  const [backup, restore] = await Promise.all([
    readFile("scripts/db-backup-mysql.mjs", "utf8"),
    readFile("scripts/db-restore-mysql.mjs", "utf8"),
  ]);

  assert.match(backup, /mysqldump/);
  assert.match(backup, /MYSQL_PWD/);
  assert.doesNotMatch(backup, /pg_dump|pg_restore/i);

  assert.match(restore, /mysql/);
  assert.match(restore, /--target/);
  assert.match(restore, /--apply/);
  assert.match(restore, /Production restore is disabled/);
  assert.doesNotMatch(restore, /pg_dump|pg_restore/i);
});

test("W6/W7/W8 migration coordination files are present", async () => {
  const paths = [
    "docs/ongoing-migration.md",
    "docs/W6-CHECKLIST.md",
    "docs/W7-CHECKLIST.md",
    "docs/W8-CHECKLIST.md",
    "docs/HOSTINGER-MYSQL-RUNBOOK.md",
  ];

  await Promise.all(paths.map((path) => readFile(path, "utf8")));
});

test("W6/W7 files contain no credential-shaped literals or Neon imports", async () => {
  const paths = [
    "scripts/migrate-postgres-to-mysql/run.mjs",
    "scripts/db-backup-mysql.mjs",
    "scripts/db-restore-mysql.mjs",
  ];
  const contents = await Promise.all(paths.map((path) => readFile(path, "utf8")));
  const combined = contents.join("\n");

  assert.doesNotMatch(combined, /@neon\/|NEON_AUTH_|AWS_SECRET_ACCESS_KEY|RAZORPAY_/i);
  assert.doesNotMatch(combined, /postgresql:\/\/[^/"\s]*:[^@"\s]+@|mysql:\/\/[^/"\s]*:[^@"\s]+@/i);
});

test("W6 validate mode accepts synthetic JSONL and reports invalid product tags", async () => {
  const fixture = await mkdtemp(join(tmpdir(), "w6-export-"));
  try {
    await mkdir(join(fixture, "migration-fixture"), { recursive: true });
    const exportDir = join(fixture, "migration-fixture");
    const tables = [
      "user",
      "Category",
      "Product",
      "ProductReview",
      "WishlistItem",
      "Address",
      "ProductImage",
      "StoreSetting",
      "HomeCarouselSlide",
      "Reel",
      "Session",
      "Account",
      "Verification",
      "Order",
      "OrderItem",
      "OrderServiceRequest",
      "PaymentWebhookEvent",
    ];
    await Promise.all(
      tables.map((table) => writeFile(join(exportDir, `${table}.jsonl`), "")),
    );
    await writeFile(join(exportDir, "user.jsonl"), '{"id":"user-1","email":"synthetic@example.invalid"}\n');
    await writeFile(join(exportDir, "Product.jsonl"), '{"id":"product-1","tags":["synthetic"]}\n');

    const result = spawnSync(
      process.execPath,
      [
        "scripts/migrate-postgres-to-mysql/run.mjs",
        "validate",
        "--export-dir",
        exportDir,
      ],
      { cwd: process.cwd(), encoding: "utf8" },
    );

    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /valid/);

    await unlink(join(exportDir, "Address.jsonl"));
    const missingTableResult = spawnSync(
      process.execPath,
      [
        "scripts/migrate-postgres-to-mysql/run.mjs",
        "validate",
        "--export-dir",
        exportDir,
      ],
      { cwd: process.cwd(), encoding: "utf8" },
    );
    assert.equal(missingTableResult.status, 1);
    assert.match(missingTableResult.stdout, /invalid/);
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
});

test("W6 import reporting includes resumability state and per-batch upserts", async () => {
  const source = await readFile(
    "scripts/migrate-postgres-to-mysql/run.mjs",
    "utf8",
  );

  assert.match(source, /import-progress\.json/);
  assert.match(source, /completedRows/);
  assert.match(source, /offset \+= 500/);
  assert.match(source, /ON DUPLICATE KEY UPDATE/);
  assert.match(source, /runCheckedWithInput\("mysql", mysql\.args/);
  assert.doesNotMatch(source, /mysqlArgs\(target, \["--execute", statement\]\)/);
});
