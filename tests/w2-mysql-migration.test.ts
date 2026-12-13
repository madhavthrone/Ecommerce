import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = path.resolve(process.cwd());

async function collectTypeScriptFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectTypeScriptFiles(fullPath)));
    } else if (entry.isFile() && entry.name.endsWith(".ts")) {
      files.push(fullPath);
    }
  }
  return files;
}

test("W2 routes and helpers contain no PostgreSQL-only raw SQL constructs", async () => {
  const directories = [
    path.join(root, "app", "api", "admin", "categories"),
    path.join(root, "app", "api", "admin", "products"),
    path.join(root, "app", "api", "admin", "reviews"),
    path.join(root, "app", "api", "admin", "users"),
    path.join(root, "app", "api", "products"),
    path.join(root, "app", "api", "categories"),
  ];
  const files = (
    await Promise.all(
      directories.map((directory) => collectTypeScriptFiles(directory)),
    )
  ).flat();
  files.push(
    path.join(root, "app", "api", "admin", "notifications", "route.ts"),
    path.join(root, "app", "api", "admin", "settings", "route.ts"),
    path.join(root, "lib", "catalog.ts"),
    path.join(root, "lib", "homepage-content.ts"),
    path.join(root, "lib", "public-reviews.ts"),
    path.join(root, "lib", "store-settings.ts"),
  );

  const forbidden = [
    /\$queryRaw/,
    /\$executeRaw/,
    /\bILIKE\b/i,
    /\bRETURNING\b/i,
    /\bON\s+CONFLICT\b/i,
    /\bFOR\s+UPDATE\b/i,
    /\bSPLIT_PART\s*\(/i,
    /\bto_jsonb\s*\(/i,
    /\bjsonb\b/i,
    /\bCOUNT\(\*\)::/i,
  ];

  for (const file of files) {
    const source = await readFile(file, "utf8");
    for (const pattern of forbidden) {
      assert.doesNotMatch(
        source,
        pattern,
        `${path.relative(root, file)} contains PostgreSQL-specific SQL ${pattern}`,
      );
    }
  }
});
