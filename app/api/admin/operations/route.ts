import { readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-api";
import { hasDatabaseEnvironment, hasAuthEnvironment } from "@/lib/auth-env";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const admin = await requireAdmin(request.headers);
  if (admin instanceof Response) return admin;

  let database: "ok" | "unconfigured" | "error" = hasDatabaseEnvironment() ? "ok" : "unconfigured";
  if (database === "ok") {
    try {
      await prisma.$queryRaw`SELECT 1 AS health`;
    } catch {
      database = "error";
    }
  }

  let latestLocalBackup: { filename: string; modifiedAt: string; bytes: number } | null = null;
  try {
    const directory = join(process.cwd(), "backups");
    const files = await readdir(directory);
    const candidates = await Promise.all(files.filter((file) => file.endsWith(".dump") || file.endsWith(".sql")).map(async (filename) => {
      const details = await stat(join(directory, filename));
      return { filename, modifiedAt: details.mtime.toISOString(), bytes: details.size };
    }));
    latestLocalBackup = candidates.sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt))[0] ?? null;
  } catch {
    // The ignored local backup directory is optional and may not exist on hosted runtimes.
  }

  return NextResponse.json({
    health: { application: "ok", database, auth: hasAuthEnvironment() ? "configured" : "unconfigured" },
    alerting: process.env.ERROR_ALERT_WEBHOOK_URL ? "configured" : "not configured",
    latestLocalBackup,
    backupSchedule: "not configured",
    retention: "not configured",
  }, { headers: { "Cache-Control": "no-store" } });
}
