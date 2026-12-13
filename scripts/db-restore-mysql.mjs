import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { readFile } from "node:fs/promises";

const databaseUrl = process.env.MYSQL_DATABASE_URL;
const backupPath = process.argv[2];
const apply = process.argv.includes("--apply");

if (!databaseUrl || !backupPath) {
  console.error(
    "Usage: MYSQL_DATABASE_URL=mysql://... pnpm db:restore-mysql -- <backup.sql> --target <database-name> --apply",
  );
  process.exit(2);
}

let target;
try {
  target = new URL(databaseUrl);
  if (target.protocol !== "mysql:") throw new Error("invalid protocol");
} catch {
  console.error("MYSQL_DATABASE_URL must be a mysql:// URL.");
  process.exit(2);
}

const targetIndex = process.argv.indexOf("--target");
const expectedTarget = targetIndex >= 0 ? process.argv[targetIndex + 1] : "";
const actualTarget = decodeURIComponent(target.pathname.replace(/^\/+/, ""));

if (!expectedTarget || expectedTarget !== actualTarget) {
  console.error("Refusing restore: --target must exactly match the target database name.");
  process.exit(2);
}

if (!apply) {
  try {
    await readFile(resolve(backupPath));
  } catch {
    console.error("Restore preview failed: backup file could not be read.");
    process.exit(2);
  }
  console.error("Restore preview only: re-run with --apply after isolated restore review.");
  process.exit(0);
}

if (process.argv.includes("--enable-production")) {
  console.error("Production restore is disabled by this migration workstream.");
  process.exit(2);
}

const child = spawn(
  "mysql",
  [
    `--host=${target.hostname}`,
    `--port=${target.port || "3306"}`,
    `--user=${decodeURIComponent(target.username)}`,
    `--database=${actualTarget}`,
  ],
  {
    stdio: ["pipe", "inherit", "inherit"],
    windowsHide: true,
    env: {
      ...process.env,
      MYSQL_PWD: decodeURIComponent(target.password),
    },
  },
);

try {
  child.stdin.end(await readFile(resolve(backupPath)));
} catch {
  console.error("Could not read the MySQL backup file.");
  child.kill();
  process.exitCode = 2;
}

child.on("error", (error) => {
  if (error.code === "ENOENT") {
    console.error("mysql was not found. Install MySQL client tools and ensure mysql is on PATH.");
  } else {
    console.error("MySQL restore failed.");
  }
  process.exitCode = 1;
});

child.on("exit", (code) => {
  if (code !== 0) process.exitCode = code ?? 1;
  else console.info("MySQL restore completed.");
});
