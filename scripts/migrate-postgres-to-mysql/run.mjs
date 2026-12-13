import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";

const args = process.argv.slice(2);
const mode = args.includes("--apply") ? "apply" : "dry-run";
const targetArg = args.find((value) => value.startsWith("--target="));
const targetName = targetArg?.slice("--target=".length);
const outputArg = args.find((value) => value.startsWith("--output="));
const output = resolve(outputArg?.slice("--output=".length) ?? "backups/postgres-source.dump");

if (mode === "dry-run") {
  console.log("Migration tool is in dry-run mode.");
  console.log("No database is exported, imported, changed, or queried.");
  console.log("To export a source backup, set SOURCE_DATABASE_URL and run:");
  console.log("  pnpm db:postgres-export -- --output=backups/postgres-source.dump --target=<mysql-database>");
  process.exit(0);
}

const sourceUrl = process.env.SOURCE_DATABASE_URL;
const targetUrl = process.env.TARGET_DATABASE_URL;
if (!sourceUrl || !targetUrl) {
  throw new Error("Set SOURCE_DATABASE_URL and TARGET_DATABASE_URL for an explicit apply.");
}
if (!targetName) {
  throw new Error("Apply requires --target=<exact-target-database-name>.");
}

let actualTarget;
try {
  actualTarget = decodeURIComponent(new URL(targetUrl).pathname.slice(1));
} catch {
  throw new Error("TARGET_DATABASE_URL must be a valid MySQL URL.");
}
if (actualTarget !== targetName) {
  throw new Error(
    `Refusing apply: target name ${targetName} does not match TARGET_DATABASE_URL.`,
  );
}

await mkdir(resolve(output, ".."), { recursive: true });
const child = spawn(
  "pg_dump",
  ["--format=custom", "--no-owner", "--file", output, sourceUrl],
  { stdio: "inherit", windowsHide: true },
);
child.on("error", (error) => {
  console.error(error.code === "ENOENT" ? "pg_dump was not found." : error.message);
  process.exitCode = 1;
});
child.on("exit", (code) => {
  if (code !== 0) process.exitCode = code ?? 1;
  else {
    console.log(`Source export written to ${output}`);
    console.log(
      "This tool exports only; it does not import or transform MySQL rows. W6 import/reconciliation remains staging-gated.",
    );
  }
});
