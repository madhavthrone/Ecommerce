import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";

// PostgreSQL provenance only. Archived scripts are not exposed by package.json.

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("Set DATABASE_URL before running a database backup.");

const outputArg = process.argv[2];
const stamp = new Date().toISOString().replaceAll(":", "-").replaceAll(".", "-");
const output = resolve(outputArg ?? `backups/ecommerce-${stamp}.dump`);
await mkdir(dirname(output), { recursive: true });

const child = spawn("pg_dump", ["--format=custom", "--no-owner", "--file", output, databaseUrl], {
  stdio: "inherit",
  windowsHide: true,
});
child.on("error", (error) => {
  if (error.code === "ENOENT") console.error("pg_dump was not found. Install PostgreSQL client tools and ensure pg_dump is on PATH.");
  else console.error(error.message);
  process.exitCode = 1;
});
child.on("exit", (code) => {
  if (code !== 0) process.exitCode = code ?? 1;
  else console.info(`Database backup written to ${output}`);
});
