import { spawn } from "node:child_process";
import { resolve } from "node:path";

// PostgreSQL provenance only. Archived scripts are not exposed by package.json.

const databaseUrl = process.env.DATABASE_URL;
const backupPath = process.argv[2];
const apply = process.argv.includes("--apply");
if (!databaseUrl || !backupPath) {
  console.error("Usage: DATABASE_URL=... pnpm db:restore -- <backup.dump> --target <database-name> --apply");
  process.exit(2);
}

const targetIndex = process.argv.indexOf("--target");
const expectedTarget = targetIndex >= 0 ? process.argv[targetIndex + 1] : "";
let actualTarget;
try {
  actualTarget = decodeURIComponent(new URL(databaseUrl).pathname.slice(1));
} catch {
  console.error("DATABASE_URL is not a valid PostgreSQL URL.");
  process.exit(2);
}
if (!expectedTarget || expectedTarget !== actualTarget) {
  console.error(`Refusing restore: --target must exactly match the database name (${actualTarget}).`);
  process.exit(2);
}
if (!apply) {
  console.error(`Restore preview: ${resolve(backupPath)} will replace database ${actualTarget}. Re-run with --apply to perform the destructive restore.`);
  process.exit(2);
}

const child = spawn("pg_restore", ["--clean", "--if-exists", "--no-owner", "--dbname", databaseUrl, resolve(backupPath)], {
  stdio: "inherit",
  windowsHide: true,
});
child.on("error", (error) => {
  if (error.code === "ENOENT") console.error("pg_restore was not found. Install PostgreSQL client tools and ensure pg_restore is on PATH.");
  else console.error(error.message);
  process.exitCode = 1;
});
child.on("exit", (code) => {
  if (code !== 0) process.exitCode = code ?? 1;
  else console.info(`Database ${actualTarget} restored from ${resolve(backupPath)}`);
});
