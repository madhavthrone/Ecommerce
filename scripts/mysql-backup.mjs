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
try {
  databaseName = decodeURIComponent(new URL(databaseUrl).pathname.slice(1));
} catch {
  throw new Error("DATABASE_URL must be a valid MySQL URL.");
}

const child = spawn(
  "mysqldump",
  ["--single-transaction", "--routines", "--triggers", "--databases", databaseName],
  {
    stdio: ["ignore", "pipe", "inherit"],
    windowsHide: true,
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
