import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const repoRoot = path.resolve(import.meta.dirname, "..");

async function listTsFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...await listTsFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith(".ts")) {
      files.push(fullPath);
    }
  }
  return files;
}

test("W1 routes and helpers use Prisma-compatible database operations", async () => {
  const roots = [
    path.join(repoRoot, "app", "api", "orders"),
    path.join(repoRoot, "app", "api", "admin", "orders"),
    path.join(repoRoot, "app", "api", "admin", "order-requests"),
    path.join(repoRoot, "app", "api", "webhooks", "razorpay"),
  ];
  const files = (
    await Promise.all(roots.map((root) => listTsFiles(root)))
  ).flat();
  files.push(path.join(repoRoot, "lib", "order-lifecycle.ts"), path.join(repoRoot, "lib", "payment-capture.ts"));

  const forbidden = [
    /\$queryRaw/,
    /\$executeRaw/,
    /\bFOR UPDATE\b/i,
    /\bSKIP LOCKED\b/i,
    /\bRETURNING\b/i,
    /\bON CONFLICT\b/i,
  ];

  for (const file of files) {
    const source = await readFile(file, "utf8");
    for (const pattern of forbidden) {
      assert.doesNotMatch(source, pattern, `${path.relative(repoRoot, file)}: ${pattern}`);
    }
  }
});

test("W1 uses guarded stock and payment state updates", async () => {
  const files = [
    path.join(repoRoot, "app", "api", "orders", "route.ts"),
    path.join(repoRoot, "app", "api", "orders", "[reference]", "payment", "route.ts"),
    path.join(repoRoot, "app", "api", "orders", "[reference]", "verify", "route.ts"),
    path.join(repoRoot, "app", "api", "webhooks", "razorpay", "route.ts"),
    path.join(repoRoot, "lib", "order-lifecycle.ts"),
    path.join(repoRoot, "lib", "payment-capture.ts"),
  ];
  const source = (
    await Promise.all(files.map((file) => readFile(file, "utf8")))
  ).join("\n");

  assert.match(source, /stock:\s*\{\s*decrement:/);
  assert.match(source, /stock:\s*\{\s*increment:/);
  assert.match(source, /paymentStatus:\s*\{\s*in:/);
  assert.match(source, /inventoryExpiresAt:\s*\{?\s*(lte|gt):/);
});
