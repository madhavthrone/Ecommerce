import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  mkdir,
  readFile,
  writeFile,
} from "node:fs/promises";
import { dirname, resolve } from "node:path";

const TABLES = [
  "user",
  "Category",
  "Product",
  "ProductReview",
  "WishlistItem",
  "Address",
  "ProductImage",
  "StoreSetting",
  "HomeCarouselSlide",
  "Reel",
  "Session",
  "Account",
  "Verification",
  "Order",
  "OrderItem",
  "OrderServiceRequest",
  "PaymentWebhookEvent",
];

const args = new Set(process.argv.slice(2));
const mode = process.argv[2] ?? "dry-run";
const exportIndex = process.argv.indexOf("--export-dir");
const exportDir = resolve(
  exportIndex >= 0 ? process.argv[exportIndex + 1] : "migration-export",
);
const confirmIndex = process.argv.indexOf("--confirm-target");
const confirmedTarget = confirmIndex >= 0 ? process.argv[confirmIndex + 1] : "";

function parseDatabaseUrl(value, expectedProtocol) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== `${expectedProtocol}:`) return null;
    return {
      host: url.hostname,
      port: url.port || (expectedProtocol === "postgresql" ? "5432" : "3306"),
      username: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: decodeURIComponent(url.pathname.replace(/^\/+/, "")),
      sslmode: url.searchParams.get("sslmode") ?? "require",
    };
  } catch {
    return null;
  }
}

function toolAvailable(command, argsForVersion) {
  const result = spawnSync(command, argsForVersion, {
    encoding: "utf8",
    windowsHide: true,
  });
  return result.status === 0;
}

function runChecked(command, commandArgs, options = {}) {
  const result = spawnSync(command, commandArgs, {
    encoding: "utf8",
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
    ...options,
  });
  if (result.status !== 0) {
    const detail = (result.stderr ?? "").trim();
    throw new Error(
      `${command} failed${detail ? `: ${detail.replace(/\r?\n/g, " ").slice(0, 500)}` : ""}`,
    );
  }
  return result.stdout ?? "";
}

function runCheckedWithInput(command, commandArgs, input, options = {}) {
  const result = spawnSync(command, commandArgs, {
    encoding: "utf8",
    windowsHide: true,
    stdio: ["pipe", "ignore", "ignore"],
    input,
    ...options,
  });
  if (result.status !== 0) {
    const status = result.status === null ? "unknown status" : `exit code ${result.status}`;
    throw new Error(
      `${command} failed with ${status}; stderr was suppressed to protect row values.`,
    );
  }
}

function postgresqlArgs(config, commandArgs) {
  const argsForCommand = [
    "--no-password",
    "--host",
    config.host,
    "--port",
    config.port,
    "--username",
    config.username,
    "--dbname",
    config.database,
    ...commandArgs,
  ];
  return {
    args: argsForCommand,
    env: {
      ...process.env,
      PGPASSWORD: config.password,
      PGSSLMODE: config.sslmode,
    },
  };
}

function mysqlArgs(config, commandArgs) {
  return {
    args: [
      "--protocol=tcp",
      `--host=${config.host}`,
      `--port=${config.port}`,
      `--user=${config.username}`,
      `--database=${config.database}`,
      "--batch",
      "--raw",
      "--skip-column-names",
      ...commandArgs,
    ],
    env: {
      ...process.env,
      MYSQL_PWD: config.password,
    },
  };
}

function mysqlIdentifier(identifier) {
  return `\`${identifier.replaceAll("`", "``")}\``;
}

function mysqlLiteral(value) {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "NULL";
  if (typeof value === "boolean") return value ? "1" : "0";
  if (typeof value === "object") return `'${JSON.stringify(value).replaceAll("\\", "\\\\").replaceAll("'", "''")}'`;
  return `'${String(value).replaceAll("\\", "\\\\").replaceAll("\0", "\\0").replaceAll("'", "''")}'`;
}

async function readImageRows(file) {
  const content = await readFile(file, "utf8");
  return content
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

async function exportTable(source, table) {
  await mkdir(exportDir, { recursive: true });
  const quotedTable = table === "user" ? '"user"' : `"${table}"`;
  const query = `COPY (SELECT row_to_json(t)::text FROM ${quotedTable} t) TO STDOUT`;
  const pg = postgresqlArgs(source, ["--command", query]);
  const stdout = runChecked("psql", pg.args, { env: pg.env });
  const rows = stdout
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => JSON.parse(line));
  const file = resolve(exportDir, `${table}.jsonl`);
  await writeFile(
    file,
    rows.map((row) => JSON.stringify(row)).join("\n") + (rows.length ? "\n" : ""),
    "utf8",
  );
  const canonicalHash = createHash("sha256");
  for (const row of rows) {
    canonicalHash.update(`${JSON.stringify(row)}\n`);
  }
  return { count: rows.length, sha256: canonicalHash.digest("hex") };
}

async function importTable(target, table) {
  const file = resolve(exportDir, `${table}.jsonl`);
  const content = await readFile(file, "utf8");

  const rows = content
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => JSON.parse(line));

  const progressFile = resolve(exportDir, "import-progress.json");
  let progress = {};
  try {
    progress = JSON.parse(await readFile(progressFile, "utf8"));
  } catch {
    progress = {};
  }
  let offset = Number(progress[table]?.completedRows ?? 0);
  if (!Number.isInteger(offset) || offset < 0 || offset > rows.length) offset = 0;

  for (; offset < rows.length; offset += 500) {
    const batch = rows.slice(offset, offset + 500);
    const statements = [];
    for (const row of batch) {
      const columns = Object.keys(row);
      const values = columns.map((column) => mysqlLiteral(row[column]));
      const updateColumns = columns.filter((column) => column !== "id");
      const updateClause =
        updateColumns.length > 0
          ? ` ON DUPLICATE KEY UPDATE ${updateColumns
              .map((column) => `${mysqlIdentifier(column)} = VALUES(${mysqlIdentifier(column)})`)
              .join(", ")}`
          : "";
      const statement = `INSERT INTO ${mysqlIdentifier(table)} (${columns.map(mysqlIdentifier).join(", ")}) VALUES (${values.join(", ")})${updateClause};`;
      statements.push(statement);
    }
    if (statements.length > 0) {
      const mysql = mysqlArgs(target, []);
      runCheckedWithInput("mysql", mysql.args, statements.join("\n"), {
        env: mysql.env,
      });
    }
    progress[table] = {
      completedRows: Math.min(offset + batch.length, rows.length),
      updatedAt: new Date().toISOString(),
    };
    await writeFile(progressFile, JSON.stringify(progress, null, 2) + "\n", "utf8");
  }
  return rows.length;
}

async function validateExportDir() {
  await mkdir(exportDir, { recursive: true });
  const report = {
    generatedAt: new Date().toISOString(),
    tables: {},
    valid: true,
  };

  for (const table of TABLES) {
    const file = resolve(exportDir, `${table}.jsonl`);
    const result = { count: 0, uniqueIds: 0, duplicateIds: 0, validJsonLines: 0, invalidJsonLines: 0 };
    let content;
    try {
      content = await readFile(file, "utf8");
    } catch {
      report.tables[table] = { ...result, present: false };
      report.valid = false;
      continue;
    }

    const ids = new Set();
    for (const line of content.split(/\r?\n/).filter(Boolean)) {
      result.count += 1;
      try {
        const row = JSON.parse(line);
        result.validJsonLines += 1;
        if (typeof row.id === "string" && row.id.length > 0) {
          if (ids.has(row.id)) result.duplicateIds += 1;
          ids.add(row.id);
        }
        if (table === "Product" && row.tags !== undefined && !Array.isArray(row.tags)) {
          result.invalidJsonLines += 1;
        }
      } catch {
        result.invalidJsonLines += 1;
      }
    }
    result.uniqueIds = ids.size;
    const present = true;
    report.tables[table] = { ...result, present };
    if (result.invalidJsonLines > 0 || result.duplicateIds > 0) report.valid = false;
  }

  await writeFile(
    resolve(exportDir, "validation.json"),
    JSON.stringify(report, null, 2) + "\n",
    "utf8",
  );
  return report;
}

async function reconcile(source, target) {
  const report = {
    generatedAt: new Date().toISOString(),
    tables: {},
  };

  for (const table of TABLES) {
    const quotedTable = table === "user" ? '"user"' : `"${table}"`;
    const pg = postgresqlArgs(source, [
      "--tuples-only",
      "--no-align",
      "--command",
      `SELECT COUNT(*) FROM ${quotedTable};`,
    ]);
    const sourceCount = Number((runChecked("psql", pg.args, { env: pg.env }).trim()));

    const mysql = mysqlArgs(target, [
      "--execute",
      `SELECT COUNT(*) FROM ${mysqlIdentifier(table)};`,
    ]);
    const targetCount = Number((runChecked("mysql", mysql.args, { env: mysql.env }).trim()));

    report.tables[table] = { sourceCount, targetCount, match: sourceCount === targetCount };
  }

  const reportFile = resolve(exportDir, "reconciliation.json");
  await mkdir(dirname(reportFile), { recursive: true });
  await writeFile(reportFile, JSON.stringify(report, null, 2) + "\n", "utf8");
  return report;
}

const sourceUrl = process.env.SOURCE_DATABASE_URL ?? "";
const targetUrl = process.env.TARGET_DATABASE_URL ?? "";
const source = parseDatabaseUrl(sourceUrl, "postgresql");
const target = parseDatabaseUrl(targetUrl, "mysql");

if (mode === "help" || mode === "--help") {
  console.log(
    "Usage:\n" +
      "  node scripts/migrate-postgres-to-mysql/run.mjs dry-run\n" +
      "  node scripts/migrate-postgres-to-mysql/run.mjs export --export-dir <dir>\n" +
      "  node scripts/migrate-postgres-to-mysql/run.mjs import --export-dir <dir> --confirm-target <database>\n" +
      "  node scripts/migrate-postgres-to-mysql/run.mjs reconcile --export-dir <dir>\n" +
      "  node scripts/migrate-postgres-to-mysql/run.mjs validate --export-dir <dir>",
  );
  process.exit(0);
}

if (mode === "dry-run") {
  console.log("Dry run only: no database reads or writes.");
  console.log(`Source PostgreSQL URL: ${source ? "valid shape" : "missing/invalid"}`);
  console.log(`Target MySQL URL: ${target ? "valid shape" : "missing/invalid"}`);
  console.log(`psql: ${toolAvailable("psql", ["--version"]) ? "available" : "not found"}`);
  console.log(`mysql: ${toolAvailable("mysql", ["--version"]) ? "available" : "not found"}`);
  console.log(`Tables planned: ${TABLES.length}`);
  process.exit(0);
}

if (mode === "validate") {
  const report = await validateExportDir();
  console.log(`Export validation complete: ${report.valid ? "valid" : "invalid"}.`);
  if (!report.valid) process.exitCode = 1;
  process.exit();
}

if (!source) throw new Error("SOURCE_DATABASE_URL must be a PostgreSQL URL.");
if (!["export", "reconcile"].includes(mode) && !target) {
  throw new Error("TARGET_DATABASE_URL must be a mysql:// URL.");
}

if (args.has("--enable-production")) {
  throw new Error("Production apply is disabled by this migration workstream.");
}

if (mode === "export") {
  if (!toolAvailable("psql", ["--version"])) {
    throw new Error("psql is required for source export.");
  }
  await mkdir(exportDir, { recursive: true });
  const summary = {};
  for (const table of TABLES) {
    summary[table] = await exportTable(source, table);
  }
  const imageFile = resolve(exportDir, "ProductImage.jsonl");
  const imageRows = await readImageRows(imageFile);
  const imageManifest = imageRows.map((row) => ({
    id: row.id ?? null,
    urlSha256: createHash("sha256")
      .update(typeof row.url === "string" ? row.url : "")
      .digest("hex"),
    position: row.position ?? null,
    productId: row.productId ?? null,
  }));
  await writeFile(
    resolve(exportDir, "image-manifest.json"),
    JSON.stringify({
      generatedAt: new Date().toISOString(),
      total: imageManifest.length,
      rows: imageManifest,
    }, null, 2) + "\n",
    "utf8",
  );
  await writeFile(
    resolve(exportDir, "export-summary.json"),
    JSON.stringify({
      generatedAt: new Date().toISOString(),
      tables: summary,
      privateValuesWrittenToLog: false,
    }, null, 2) + "\n",
    "utf8",
  );
  console.log(`Source export completed: ${Object.values(summary).reduce((sum, entry) => sum + entry.count, 0)} rows.`);
} else if (mode === "import") {
  if (!toolAvailable("mysql", ["--version"])) {
    throw new Error("mysql client is required for target import.");
  }
  if (!target) throw new Error("TARGET_DATABASE_URL must be a mysql:// URL.");
  if (!confirmedTarget || confirmedTarget !== target.database) {
    throw new Error(
      "Refusing import: --confirm-target must exactly match the target database name.",
    );
  }
  const summary = {};
  for (const table of TABLES) {
    summary[table] = await importTable(target, table);
  }
  await writeFile(
    resolve(exportDir, "import-summary.json"),
    JSON.stringify({
      generatedAt: new Date().toISOString(),
      targetDatabase: target.database,
      tables: summary,
    }, null, 2) + "\n",
    "utf8",
  );
  console.log(`Target staging import completed: ${Object.values(summary).reduce((sum, count) => sum + count, 0)} rows.`);
} else if (mode === "reconcile") {
  if (!toolAvailable("psql", ["--version"])) {
    throw new Error("psql is required for reconciliation.");
  }
  if (!toolAvailable("mysql", ["--version"])) {
    throw new Error("mysql client is required for reconciliation.");
  }
  if (!target) throw new Error("TARGET_DATABASE_URL must be a mysql:// URL.");
  if (!confirmedTarget || confirmedTarget !== target.database) {
    throw new Error(
      "Refusing reconciliation: --confirm-target must exactly match the target database name.",
    );
  }
  const report = await reconcile(source, target);
  const mismatches = Object.values(report.tables).filter((entry) => !entry.match).length;
  console.log(`Reconciliation complete: ${mismatches} table mismatches.`);
} else {
  throw new Error(`Unknown mode: ${mode}`);
}
