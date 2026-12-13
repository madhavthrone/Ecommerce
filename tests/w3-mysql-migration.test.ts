import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const repoRoot = path.resolve(import.meta.dirname, "..");

test("W3 account routes use portable Prisma operations", async () => {
  const files = [
    "app/api/account/route.ts",
    "app/api/account/deletion-otp/route.ts",
    "app/api/addresses/route.ts",
    "app/api/addresses/[id]/route.ts",
    "app/api/wishlist/route.ts",
    "app/api/wishlist/[productId]/route.ts",
    "app/api/wishlist/sync/route.ts",
    "lib/account-access.ts",
    "lib/account-deletion.ts",
  ];

  for (const file of files) {
    const source = await readFile(path.join(repoRoot, file), "utf8");
    assert.doesNotMatch(source, /\$queryRaw/i, `${file} uses $queryRaw`);
    assert.doesNotMatch(source, /\$executeRaw/i, `${file} uses $executeRaw`);
    assert.doesNotMatch(source, /\bFOR UPDATE\b/i, `${file} uses FOR UPDATE`);
  }
});

test("W3 preserves address and wishlist invariants", async () => {
  const addressSource = await readFile(
    path.join(repoRoot, "app/api/addresses/route.ts"),
    "utf8",
  );
  const wishlistSource = await readFile(
    path.join(repoRoot, "app/api/wishlist/sync/route.ts"),
    "utf8",
  );

  assert.match(addressSource, /count\s*>=\s*MAX_SAVED_ADDRESSES/i);
  assert.match(addressSource, /prisma\.\$transaction/);
  assert.match(wishlistSource, /skipDuplicates:\s*true/);
  assert.match(wishlistSource, /category:\s*\{\s*isActive:\s*true/);
});
