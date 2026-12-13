import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const databaseUrl = process.env.MYSQL_DATABASE_URL;
if (!databaseUrl) {
  throw new Error("Set MYSQL_DATABASE_URL before running a MySQL backup.");
}

let target;
try {
  target = new URL(databaseUrl);
  if (target.protocol !== "mysql:") throw new Error("invalid protocol");
} catch {
  throw new Error("MYSQL_DATABASE_URL must be a mysql:// URL.");
}

const outputArg = process.argv[2];
const stamp = new Date().toISOString().replaceAll(":", "-").replaceAll(".", "-");
const output = resolve(outputArg ?? `backups/ecommerce-mysql-${stamp}.sql`);
await mkdir(dirname(output), { recursive: true });

const args = [
  `--host=${target.hostname}`,
  `--port=${target.port || "3306"}`,
  `--user=${decodeURIComponent(target.username)}`,
  "--single-transaction",
  "--routines",
  "--triggers",
  "--events",
  "--hex-blob",
  "--default-character-set=utf8mb4",
  "--result-file",
  output,
  decodeURIComponent(target.pathname.replace(/^\/+/, "")),
];

const child = spawn("mysqldump", args, {
  stdio: "inherit",
  windowsHide: true,
  env: {
    ...process.env,
    MYSQL_PWD: decodeURIComponent(target.password),
  },
});

child.on("error", (error) => {
  if (error.code === "ENOENT") {
    console.error("mysqldump was not found. Install MySQL client tools and ensure mysqldump is on PATH.");
  } else {
    console.error("MySQL backup failed.");
  }
  process.exitCode = 1;
});

child.on("exit", (code) => {
  if (code !== 0) process.exitCode = code ?? 1;
  else console.info("MySQL backup completed.");
});
