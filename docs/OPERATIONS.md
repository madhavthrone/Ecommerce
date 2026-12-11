# Database recovery and monitoring

## PostgreSQL backup and restore

The app includes operator-run PostgreSQL logical backups using `pg_dump` and `pg_restore`. These commands require `DATABASE_URL` in the shell environment and do not read `.env.local` automatically. Install PostgreSQL client tools compatible with the server and keep them on `PATH`.

```powershell
$env:DATABASE_URL = "postgresql://USER:PASSWORD@HOST:5432/ecommerce?schema=public"
pnpm db:backup
pnpm db:backup -- backups/pre-release.dump
```

Backups use PostgreSQL custom format. Store copies outside the app host, encrypt them at rest and in transit, restrict access, and define retention to meet applicable privacy/accounting requirements. The default `backups/` directory is git-ignored. The app does not schedule backups; configure a recurring deployment job or operator scheduler and monitor its exit status.

Restoration replaces objects in the selected database and is destructive. First restore into an isolated recovery database and verify the app, migrations, orders, and reconciliation before any production recovery. Keep a separate pre-restore backup. The restore command requires both an exact database-name confirmation and `--apply`:

```powershell
$env:DATABASE_URL = "postgresql://USER:PASSWORD@HOST:5432/ecommerce_restore?schema=public"
pnpm db:restore -- backups/pre-release.dump --target ecommerce_restore
pnpm db:restore -- backups/pre-release.dump --target ecommerce_restore --apply
```

The first command previews the operation and exits without changing data. Managed PostgreSQL point-in-time recovery and automated snapshots are not configured because the hosting/database provider has not been selected. Configure and test provider recovery against agreed recovery point (RPO) and recovery time (RTO) objectives before launch.

## Error monitoring and alerts

`/api/health` checks database reachability and auth configuration. A failed database check returns HTTP 503 and sends an alert when `ERROR_ALERT_WEBHOOK_URL` is configured. Next.js server request, render, action, and route errors are captured by root `instrumentation.ts` and sent to the same webhook. Payloads include environment, route without query parameters, method, source, message, timestamp, and optional digest; they omit headers, query strings, stack traces, and request bodies. Identical fingerprints are limited to one alert per process every five minutes.

Set `ERROR_ALERT_WEBHOOK_URL` to a trusted HTTPS endpoint stored as a server secret. This is an alert transport, not an event store or dashboard; configure provider-side delivery/ownership and uptime checks against `/api/health`. Cooldown is process-local and does not deduplicate across instances. Client-only exceptions, request latency metrics, failed payment outcomes returned as ordinary API responses, and upload failures are not centrally tracked yet. No provider, alert destination, schedule, or production credentials are configured in this workspace.

The admin Settings page reports application/database/auth status, webhook configuration, and the newest `.dump` file found in the local `backups/` directory. That local-file status is informational and does not verify that a dump is restorable or safely stored off-host. It explicitly reports backup schedule and retention as unconfigured; set those up in the selected deployment environment.
