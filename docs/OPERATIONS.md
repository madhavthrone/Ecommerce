# Database recovery and monitoring

## MySQL backup and restore

The app includes operator-run MySQL backups using `mysqldump` and restores using `mysql`. These commands require `DATABASE_URL` in the shell environment and do not read `.env.local` automatically. Install MySQL client tools and keep them on `PATH`.

```powershell
$env:DATABASE_URL = "mysql://USER:PASSWORD@HOST:3306/ecommerce"
pnpm db:backup
pnpm db:backup -- backups/pre-release.sql
```

Backups are SQL dumps. Store copies outside the app host, encrypt them at rest and in transit, restrict access, and define retention to meet applicable privacy/accounting requirements. The default `backups/` directory is git-ignored. The app does not schedule backups; configure a recurring deployment job or operator scheduler and monitor its exit status.

Restoration replaces data in the selected database and is destructive. First restore into an isolated recovery database and verify the app, migrations, orders, and reconciliation before any production recovery. Keep a separate pre-restore backup. The restore command requires both an exact database-name confirmation and `--apply`:

```powershell
$env:DATABASE_URL = "mysql://USER:PASSWORD@HOST:3306/ecommerce_restore"
pnpm db:restore -- backups/pre-release.sql --target ecommerce_restore
pnpm db:restore -- backups/pre-release.sql --target ecommerce_restore --apply
```

The first command previews the operation and exits without changing data. Managed point-in-time recovery and automated snapshots are not configured. Configure and test provider recovery against agreed recovery point (RPO) and recovery time (RTO) objectives before launch.

## Error monitoring and alerts

`/api/health` checks database reachability and auth configuration. A failed database check returns HTTP 503 and sends an alert when `ERROR_ALERT_WEBHOOK_URL` is configured. Next.js server request, render, action, and route errors are captured by root `instrumentation.ts` and sent to the same webhook. Payloads include environment, route without query parameters, method, source, message, timestamp, and optional digest; they omit headers, query strings, stack traces, and request bodies. Identical fingerprints are limited to one alert per process every five minutes.

Set `ERROR_ALERT_WEBHOOK_URL` to a trusted HTTPS endpoint stored as a server secret. This is an alert transport, not an event store or dashboard; configure provider-side delivery/ownership and uptime checks against `/api/health`. Cooldown is process-local and does not deduplicate across instances. Client-only exceptions, request latency metrics, failed payment outcomes returned as ordinary API responses, and upload failures are not centrally tracked yet. No provider, alert destination, schedule, or production credentials are configured in this workspace.

The admin Settings page reports application/database/auth status, webhook configuration, and the newest `.sql` file found in the local `backups/` directory. That local-file status is informational and does not verify that a dump is restorable or safely stored off-host. It explicitly reports backup schedule and retention as unconfigured; set those up in the selected deployment environment.

## Public origin, admin uploads, and proxy IPs

Set both `BETTER_AUTH_URL` and `NEXT_PUBLIC_SITE_URL` to the canonical production origin (`https://tulsimalas.in`) in the hosting environment, then restart/redeploy the application. Admin write routes compare the browser `Origin` against the request origin and this configured site origin to support reverse proxies without disabling CSRF protection. Image uploads additionally require a writable, persistent `HOSTINGER_UPLOAD_DIR`; otherwise the upload API returns HTTP 503 after the origin check passes.

Better Auth reads `X-Forwarded-For` by default. If the hosting proxy supplies a comma-separated proxy chain, obtain its actual proxy IPs/CIDRs from the provider and set them in `BETTER_AUTH_TRUSTED_PROXIES` as a comma-separated list. Do not guess proxy addresses or trust broad private ranges. Configure this only when the app is reachable through those proxies and the proxy replaces/controls forwarded headers; otherwise IP-based auth rate limiting may fall back to a shared bucket.
