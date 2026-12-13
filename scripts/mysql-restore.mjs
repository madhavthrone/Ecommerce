import { spawn } from "node:child_process";
import { resolve } from "node:path";
import fs from "node:fs";

const databaseUrl = process.env.DATABASE_URL;
const backupPath = process.argv[2];
const apply = process.argv.includes("--apply");
if (!databaseUrl || !backupPath) {
  console.error(
    "Usage: DATABASE_URL=... pnpm db:mysql-restore -- <backup.sql> --target <database-name> --apply",
  );
  process.exit(2);
}

const targetIndex = process.argv.indexOf("--target");
const expectedTarget = targetIndex >= 0 ? process.argv[targetIndex + 1] : "";
let actualTarget;
let databaseUrlParsed;
try {
  databaseUrlParsed = new URL(databaseUrl);
  actualTarget = decodeURIComponent(databaseUrlParsed.pathname.slice(1));
} catch {
  console.error("DATABASE_URL is not a valid MySQL URL.");
  process.exit(2);
}
const username = decodeURIComponent(databaseUrlParsed.username);
if (!databaseUrlParsed.hostname || !username) {
  console.error("DATABASE_URL must include a MySQL host and username.");
  process.exit(2);
}
if (!expectedTarget || expectedTarget !== actualTarget) {
  console.error(
    `Refusing restore: --target must exactly match the database name (${actualTarget}).`,
  );
  process.exit(2);
}
if (!apply) {
  console.error(
    `Restore preview: ${resolve(backupPath)} will replace database ${actualTarget}. Re-run with --apply to perform the destructive restore.`,
  );
  process.exit(2);
}
if (!fs.existsSync(resolve(backupPath))) {
  console.error("Backup file not found.");
  process.exit(2);
}

const child = spawn(
  "mysql",
  [
    "--host",
    databaseUrlParsed.hostname,
    "--port",
    databaseUrlParsed.port || "3306",
    "--user",
    username,
    "--database",
    actualTarget,
  ],
  {
    stdio: ["pipe", "inherit", "inherit"],
    windowsHide: true,
    env: {
      ...process.env,
      ...(databaseUrlParsed.password
        ? { MYSQL_PWD: decodeURIComponent(databaseUrlParsed.password) }
        : {}),
    },
  },
);
fs.createReadStream(resolve(backupPath)).pipe(child.stdin);
child.on("error", (error) => {
  if (error.code === "ENOENT") {
    console.error("mysql was not found. Install MySQL client tools.");
  } else {
    console.error(error.message);
  }
  process.exitCode = 1;
});
child.on("exit", (code) => {
  if (code !== 0) process.exitCode = code ?? 1;
  else console.info(`Database ${actualTarget} restored from ${resolve(backupPath)}`);
});
