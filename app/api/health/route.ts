import { NextResponse } from "next/server";
import { hasAuthEnvironment, hasDatabaseEnvironment } from "@/lib/auth-env";
import { prisma } from "@/lib/prisma";
import { sendErrorAlert } from "@/lib/error-alerts";

export async function GET() {
  const databaseConfigured = hasDatabaseEnvironment();
  const authConfigured = hasAuthEnvironment();
  let databaseStatus: "ok" | "unconfigured" | "error" = databaseConfigured
    ? "ok"
    : "unconfigured";

  if (databaseConfigured) {
    try {
      await Promise.race([
        prisma.$queryRaw`SELECT 1 AS health`,
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error("Database health check timed out.")), 4000),
        ),
      ]);
    } catch {
      databaseStatus = "error";
      await sendErrorAlert({
        source: "health-database",
        message: "Database health check failed.",
        route: "/api/health",
        method: "GET",
      });
    }
  }

  const healthy = databaseStatus !== "error";
  return NextResponse.json(
    {
      status: healthy ? "ok" : "degraded",
      database: databaseStatus,
      auth: authConfigured ? "configured" : "unconfigured",
      timestamp: new Date().toISOString(),
    },
    {
      status: healthy ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
