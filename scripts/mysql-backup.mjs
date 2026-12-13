import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("Set DATABASE_URL before running a MySQL backup.");

const outputArg = process.argv[2];
const stamp = new Date().toISOString().replaceAll(":", "-").replaceAll(".", "-");
const output = resolve(outputArg ?? `backups/ecommerce-mysql-${stamp}.sql`);
await mkdir(dirname(output), { recursive: true });

let databaseName;
let databaseUrlParsed;
try {
  databaseUrlParsed = new URL(databaseUrl);
  databaseName = decodeURIComponent(databaseUrlParsed.pathname.slice(1));
} catch {
  throw new Error("DATABASE_URL must be a valid MySQL URL.");
}
if (!databaseUrlParsed.hostname || !databaseName) {
  throw new Error("DATABASE_URL must include a MySQL host and database name.");
}

const port = databaseUrlParsed.port || "3306";
const username = decodeURIComponent(databaseUrlParsed.username);
if (!username) throw new Error("DATABASE_URL must include a MySQL username.");

const child = spawn(
  "mysqldump",
  [
    "--host",
    databaseUrlParsed.hostname,
    "--port",
    port,
    "--user",
    username,
    "--single-transaction",
    "--routines",
    "--triggers",
    "--databases",
    databaseName,
  ],
  {
    stdio: ["ignore", "pipe", "inherit"],
    windowsHide: true,
    env: {
      ...process.env,
      ...(databaseUrlParsed.password
        ? { MYSQL_PWD: decodeURIComponent(databaseUrlParsed.password) }
        : {}),
    },
  },
);

const fs = await import("node:fs");
const stream = fs.createWriteStream(output, { encoding: "utf8" });
child.stdout.pipe(stream);
child.on("error", (error) => {
  if (error.code === "ENOENT") {
    console.error("mysqldump was not found. Install MySQL client tools.");
  } else {
    console.error(error.message);
  }
  process.exitCode = 1;
});
child.on("exit", (code) => {
  if (code !== 0) process.exitCode = code ?? 1;
  else console.info(`MySQL backup written to ${output}`);
});
