# Hostinger MySQL Operations and Cutover Runbook

Status: staging-only planning. This runbook does not authorize a purchase, deployment,
production write, credential access, or data transfer.

## Assumptions

- Use MySQL 8.0 or the exact Hostinger-supported MySQL major/minor version.
- Use InnoDB, `utf8mb4`, and a documented case behavior selected by W0.
- Use server-side environment variables for `DATABASE_URL` and secrets.
- Keep PostgreSQL and Neon read-only during the rollback window.
- Keep uploaded files outside the Next.js build directory.
- Use the existing application release as the rollback release.

## Environment contract

Record only names and non-secret defaults:

- `DATABASE_URL`: Hostinger MySQL application connection.
- `MYSQL_DATABASE_URL`: MySQL CLI backup/restore connection for W7 scripts only.
- `BETTER_AUTH_SECRET`: W4-managed server secret.
- Existing W4/W5/W7 approved environment names remain W0-owned.

Do not copy `.env`, passwords, URLs, or customer data into this document or commits.

## Staging deployment

1. Confirm Node.js, build memory/time, Prisma engine support, request limits, and
   outbound network access with Hostinger.
2. Create an empty staging database using the exact Hostinger MySQL version.
3. Apply only the W0 active MySQL migration baseline.
4. Run `pnpm exec prisma migrate status`.
5. Run `pnpm exec prisma validate`, `pnpm test`, `pnpm exec tsc --noEmit`,
   `pnpm lint`, and `pnpm build`.
6. Run W8 MySQL integration/concurrency/browser suites.
7. Deploy with a maintenance page enabled.
8. Verify `/api/health`, authentication, uploads, catalogue, checkout sandbox, and
   payment callback behavior using synthetic data.

## Backup rehearsal

1. Set `MYSQL_DATABASE_URL` only in the operator shell.
2. Run `node scripts/db-backup-mysql.mjs backups/mysql-staging.sql`.
3. Copy the dump off-host with encryption and restricted access.
4. Restore to a disposable database:

```powershell
$env:MYSQL_DATABASE_URL="mysql://HOST:3306/ecommerce_restore"
node scripts/db-restore-mysql.mjs backups/mysql-staging.sql --target ecommerce_restore
node scripts/db-restore-mysql.mjs backups/mysql-staging.sql --target ecommerce_restore --apply
```

The preview command does not restore. The first exact target name is a safety check.
The restore script is staging-only unless separately replaced/approved by W0.

## Cutover rehearsal

1. Announce maintenance and pause writes.
2. Capture an encrypted PostgreSQL backup and upload inventory.
3. Export with W6 in source-read-only mode.
4. Import through W6 with exact target confirmation into staging MySQL.
5. Run W6 reconciliation; require zero unexplained count mismatches.
6. Copy only synthetic or approved image objects to durable storage.
7. Deploy the integrated release and run health/auth/catalogue/account/order smoke tests.
8. Record elapsed time and the maximum allowed observation window.

## Rollback

- Before MySQL accepts writes, restore traffic to the old PostgreSQL release.
- After MySQL accepts writes, do not switch it back to PostgreSQL; this may fork
  orders/payments/users.
- Keep maintenance enabled and use a separately reviewed forward-fix or
  reverse-reconciliation plan.
- Preserve the PostgreSQL snapshot and old application release until the agreed
  rollback window closes.

## Final operations

- Schedule encrypted MySQL backups and monitor each run.
- Perform and record isolated restore tests.
- Configure log access, alert delivery, restart behavior, resource alarms, TLS,
  database connection limits, and durable upload volume monitoring.
- Remove Neon/PostgreSQL variables and credentials only after W8 residual audit passes
  and the migration owner approves retirement.
