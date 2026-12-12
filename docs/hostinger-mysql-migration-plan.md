# Hostinger + MySQL Full Migration Plan

**Status:** Planning only. No infrastructure, schema, credential, or production changes are authorized by this document.

**Goal:** Move the complete production application from Neon/PostgreSQL to Hostinger/MySQL: application hosting, database, authentication, and uploaded-image storage. Retire Neon only after production behavior, data, backups, and rollback criteria pass.

**Target application:** Existing Next.js App Router storefront/admin, Prisma ORM, MySQL on the confirmed Hostinger plan, self-hosted authentication, and durable Hostinger-managed application storage. Keep Razorpay as the separately approved payment provider. Email delivery must use a user-approved Hostinger SMTP mailbox or another explicitly approved provider; do not assume one is included.

**Important:** This is a full platform migration, not a connection-string change. The current app contains PostgreSQL SQL in commerce and account flows, Neon Managed Auth, and Neon Object Storage. This plan intentionally keeps Neon available during staging and cutover; deleting or disabling it before the final retirement gate is prohibited.

## 1. Repo Baseline

Verified current implementation anchors:

- Prisma datasource is PostgreSQL; `Product.tags` is a PostgreSQL `String[]` with a GIN index; `StoreSetting.value` is JSON; the migration history contains PostgreSQL-specific SQL.
- Transactional raw SQL is used across order creation, inventory reservations/expiry, payment verification/webhooks, order requests, reviews, account deletion, addresses, wishlist, admin CRUD/listing, notifications, settings, and homepage content.
- Authentication uses `@neon/auth` through `lib/auth/server.ts`, `lib/auth.ts`, and `/api/auth/[...all]`. Neon identities map into Prisma `User` by managed identity ID/email. The Prisma `Session`, `Account`, and `Verification` models are documented as legacy and must not be assumed to contain active password credentials.
- Admin uploads prefer Cloudinary when configured, otherwise Neon Object Storage in production. Local disk upload is currently development-only. `/api/uploads/[key]` uses database references and admin authorization to control private draft images.
- PostgreSQL-specific backup/restore scripts are `scripts/db-backup.mjs` and `scripts/db-restore.mjs`. `/api/health`, admin Operations, `instrumentation.ts`, and error alerts also need to work in the target deployment.
- Current deployment configuration includes `netlify.toml`; Hostinger’s exact account plan, Node runtime constraints, MySQL version/limits, writable-storage behavior, and SMTP availability have not been verified.

Search the repo again at implementation time. The lists below are ownership starting points, not permission to skip a repository-wide residual Neon/PostgreSQL audit.

## 2. Success Criteria

Migration is complete only when all of the following are true:

1. Production app runs on the user’s already-paid Hostinger service, or the user explicitly approves any Hostinger upgrade/cost before purchase.
2. Production data is stored in Hostinger MySQL. Prisma schema, active migrations, runtime code, and operational scripts use MySQL only. Archived PostgreSQL migration provenance may remain in the repository but is not in the active migration path.
3. Neon is not required for authentication, database, object storage, builds, runtime configuration, health checks, or deploys. No production Neon credential remains configured.
4. Existing account-to-order ownership, user/admin roles, disabled/deleted flags, catalog, inventory, order/payment state, idempotency keys, service requests, reviews, settings, homepage content, and image references are preserved and reconciled.
5. Sign-up/sign-in, email verification, sign-out, session revocation, admin authorization, password recovery/reset, customer deletion, and disabled-account behavior pass end-to-end checks on the target.
6. Uploads and all currently referenced product/category/homepage/order images are readable after migration; private draft uploads remain admin-only. Uploaded files survive deployments and are included in a tested backup/restore process.
7. Checkout, inventory concurrency, COD, Razorpay order/payment verification, webhook idempotency, cancellation/return requests, admin fulfilment, and order history pass the acceptance tests below on MySQL.
8. MySQL backups are encrypted/stored off-host, scheduled, monitored, and restore-tested. Health checks, alert delivery, logs, domains, TLS, and incident ownership are confirmed.
9. Cutover and rollback are rehearsed. Neon is retired only after the user approves the retirement checklist and any retention requirements are met.

## 3. Mandatory Decisions / Stop Gates

Do not begin production migration until each gate is answered in `docs/DECISIONS.md` or an approved migration record:

### Gate A: Existing Hostinger plan

- Exact plan name, renewal date/price, and whether the four-year term covers this deployment.
- Written confirmation from Hostinger for the plan’s supported Node.js version (compatible with this repo’s Next.js version), Next.js App Router/server rendering/Route Handlers, long-running Node process, Prisma engine support, build memory/time limits, process restarts, environment secrets, deployment method, outbound network access, and request/body/time limits.
- Exact MySQL version, database size and connection limits, database host/access policy, backups/retention, charset/collation support, and whether the production Node app can connect reliably.
- Durable writable storage path/quota/permissions and whether files persist through redeploys/restores. Confirm whether Hostinger provides a mailbox/SMTP service on this account.
- Expected renewal/overage/add-on costs. No paid upgrade or provisioning without explicit user approval.

**Stop condition:** If the plan cannot run this Node app with durable uploads and a reliable MySQL connection, do not pretend MySQL solves hosting. Compare the already-paid plan’s limits with a Hostinger VPS/Cloud upgrade and the existing Neon costs; ask the user to approve a target before proceeding.

### Gate B: Authentication and customer impact

- Confirm self-hosted Better Auth (the package is already in the repository) using the supported Prisma/MySQL adapter and one shared application `User` identity is acceptable.
- Inspect the active Neon Auth account/export capabilities and terms. Do not infer password hashes are exportable or compatible from the legacy Prisma tables.
- Decide whether verified users can be securely imported with a supported credential transfer or must use a one-time password-reset/recovery process. If there is no documented, secure password-hash migration, require password resets; never export credentials through logs, spreadsheets, or agent context.
- Approve customer communications, reset/verification window, session invalidation, admin bootstrap, and account recovery procedure.
- Select email transport for OTP, verification, and password reset. Prefer the user’s confirmed Hostinger SMTP service if available; otherwise require explicit approval for another provider and its cost/data handling.

### Gate C: Storage and data handling

- Confirm the Hostinger upload path is persistent, private where needed, backed up, and large enough. Do not store uploads in an ephemeral build directory or assume Next.js `public/` is durable production storage.
- Confirm which sources exist: Neon Object Storage, existing Cloudinary URLs, local `public/uploads`, and any other referenced image URLs. Preserve current images; do not drop provider objects until reconciliation and backup pass.
- Confirm RPO/RTO, backup retention, encryption, operator access, privacy/retention requirements, and an approved maintenance window.

## 4. Parallel-Agent Operating Rules

Use **separate Git worktrees/branches per agent**. Do not have agents edit the same checkout simultaneously. A central integration lead owns merges and is the only person who edits shared files listed below. Give every agent its assigned paths, contract version, prerequisite task IDs, and a required report before starting. Agents must not opportunistically refactor unrelated code.

- One owner per file. If an out-of-scope change appears necessary, stop and request a contract change from the integration lead; do not edit another agent’s files.
- Integration lead alone owns `prisma/schema.prisma`, `prisma.config.ts`, active migration configuration/history, `package.json`, `pnpm-lock.yaml`, `.env.example`, `next.config.ts`, root deployment files, and project-wide docs/task status.
- SQL-port agents must target the schema contract frozen by the integration lead. No worker edits the Prisma schema or active migration path.
- Auth agent may request schema changes in a written contract; only the schema owner implements them. Auth agent must not edit `lib/prisma.ts` or migration files.
- Storage agent must not alter Prisma schema, admin authorization policy, or environment manifests. Request added environment names through the integration lead.
- QA owns `tests/**` and migration test evidence. Feature agents provide acceptance scenarios and may add temporary branch-local tests only if the QA owner agrees first.
- ETL agent owns only the new migration/export/import tooling and its isolated fixtures. It must not change application routes/schema or run a production import.
- Hostinger operations agent owns Hostinger deployment/runbook assets and CI/deploy files assigned by the lead; no one else edits those files.
- Never share real secrets, production connection URLs, user records, password hashes, or payment secrets in prompts, plans, commits, tickets, or logs. Use secure environment injection and synthetic fixtures.
- Every worker returns: files changed, contract version, tests run/results, known gaps, environment assumptions, and an explicit statement that no unassigned paths were modified.

## 5. Workstreams and File Ownership

| ID  | Owner                                    | Exclusive implementation scope                                                                                                                                                                                                                                                                                                                                                                     | Depends on                                                  | Deliverable                                                                                                         |
| --- | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| W0  | Integration lead / migration coordinator | `prisma/schema.prisma`, `prisma.config.ts`, active migration path and provider lock, `lib/prisma.ts`, `package.json`, `pnpm-lock.yaml`, `.env.example`, root deploy configuration, project docs, integration/merge decisions                                                                                                                                                                       | Gates A-C; baseline                                         | Frozen MySQL schema contract, reviewed migrations, integrated release candidate                                     |
| W1  | Commerce SQL agent                       | `app/api/orders/route.ts`; `app/api/orders/[reference]/**`; `app/api/webhooks/razorpay/route.ts`; `app/api/admin/orders/**`; `app/api/admin/order-requests/**`; `lib/order-lifecycle.ts`                                                                                                                                                                                                           | Frozen schema + transaction contract                        | MySQL-safe, concurrency-safe commerce routes and scenario report                                                    |
| W2  | Catalog/admin SQL agent                  | `app/api/admin/categories/**`; `app/api/admin/products/**`; `app/api/admin/reviews/**`; `app/api/admin/notifications/route.ts`; `app/api/admin/settings/route.ts`; `app/api/admin/users/**`; `app/api/products/[slug]/reviews/route.ts`; `app/api/products/route.ts`; `app/api/categories/route.ts`; `lib/catalog.ts`; `lib/homepage-content.ts`; `lib/public-reviews.ts`; `lib/store-settings.ts` | Frozen schema + query contract                              | MySQL-safe catalogue/admin/read/moderation behavior                                                                 |
| W3  | Account SQL agent                        | `app/api/account/**`; `app/api/addresses/**`; `app/api/wishlist/**`; `lib/account-access.ts`; `lib/account-deletion.ts`                                                                                                                                                                                                                                                                            | Frozen schema + identity mapping contract                   | MySQL-safe account/address/wishlist lifecycle and scenario report                                                   |
| W4  | Authentication agent                     | `lib/auth.ts`; `lib/auth/**`; `lib/auth-client.ts`; `lib/auth-env.ts`; `app/api/auth/[...all]/route.ts`; sign-in/sign-up/verify-email route and UI files; auth-specific components only                                                                                                                                                                                                            | Gate B; schema owner’s auth adapter contract                | Neon-free Better Auth implementation with verification, reset, session, role, and recovery behavior                 |
| W5  | Storage agent                            | `lib/neon-storage.ts` replacement/removal; `lib/cloudinary-storage.ts` only as needed for migration; `app/api/admin/uploads/route.ts`; `app/api/uploads/[key]/route.ts`; image-path validation helpers                                                                                                                                                                                             | Gate C; persistent-path contract                            | Hostinger-persistent, safe upload/read implementation preserving image authorization and URL behavior               |
| W6  | Data migration agent                     | New isolated `scripts/migrate-postgres-to-mysql/**` tools and synthetic fixtures only                                                                                                                                                                                                                                                                                                              | Frozen schema; source/target access approved; export format | Repeatable, resumable/testable export/import, image-copy manifest, and reconciliation report; no production cutover |
| W7  | Hostinger operations agent               | New Hostinger deployment/runbook assets and explicitly assigned deploy workflow files; `scripts/db-backup.mjs` and `scripts/db-restore.mjs` replacement design in separate MySQL implementation files                                                                                                                                                                                              | Gate A; W0 build/runtime contract                           | Staging deployment, secret/env map, MySQL backup/restore, health/alert/restore runbooks                             |
| W8  | QA/release agent                         | `tests/**`; isolated e2e/integration test config if approved; test evidence only                                                                                                                                                                                                                                                                                                                   | Frozen contracts; integrated candidate                      | MySQL-backed behavior, concurrency, migration, responsive/runtime, and cutover acceptance report                    |

**File collision notes:** `app/api/admin/users/**` belongs to W2 for raw SQL only; W4 owns auth endpoints/UI and auth libraries. `app/api/orders/**` and webhook/order-request transaction files belong only to W1. `lib/auth.ts` is an auth boundary and must not be edited by W1-W3; agents call the existing public auth helpers. W0 alone resolves schema/model changes requested by any other workstream. W7 must not modify the existing PostgreSQL backup scripts in place until the integration lead has preserved their behavior/history; implement MySQL backup/restore as a separate path first, then W0 performs the deliberate replacement.

## 6. End-to-End Phase Plan

### Phase 0 — Approve target and freeze scope

1. Complete Gates A-C with user-confirmed facts; record the exact Hostinger plan and MySQL/storage/auth/email choices.
2. Confirm this migration removes Neon Auth, Neon PostgreSQL, Neon Object Storage, Neon CLI/env tooling, and all production Neon secrets. Keep Razorpay unless separately changed; keep Cloudinary only if the user explicitly chooses it as a temporary or permanent exception.
3. Define RPO/RTO, cutover window, customer reset communications, data-retention requirements, maintenance behavior, owner/on-call contact, and accepted downtime.
4. Freeze non-migration feature work during the final baseline, staging, and cutover windows. Do not mix catalogue cleanup, payment-provider changes, or design work into migration branches.
5. Integration lead publishes a short `migration-contract-v1` covering MySQL version/collation, schema decisions, auth identity mapping, image key/path rules, environment variable names, transaction invariants, and endpoint compatibility. Agents do not start parallel edits before this contract is approved.

**Gate 0:** User approves target Hostinger plan and cost envelope; runtime/database/storage preflight passes; authentication and customer-password policy is approved.

### Phase 1 — Baseline, inventory, and recovery point

1. Capture the current source commit and run baseline `pnpm lint`, `pnpm exec tsc --noEmit`, `pnpm test`, `pnpm exec prisma validate`, and `pnpm build` where the environment permits. Record failures as pre-existing or migration-related; do not hide them.
2. Obtain a consistent, encrypted PostgreSQL backup using the current `pg_dump` mechanism. Verify backup file integrity and restore it to a disposable PostgreSQL instance; never test restore against production.
3. Record per-model row counts for `User`, `Category`, `Product`, `ProductImage`, `StoreSetting`, `HomeCarouselSlide`, `Reel`, `Address`, `WishlistItem`, `ProductReview`, `Order`, `OrderItem`, `OrderServiceRequest`, and `PaymentWebhookEvent`. Inspect legacy `Session`, `Account`, and `Verification` counts without exposing credential values.
4. Capture reconciliation aggregates: product stock; order count/status/payment-status totals; order subtotal/shipping/total sums; order-item counts and line totals; unique public references/idempotency keys; user/order ownership; active admins; review eligibility links; settings keys/types; image URL counts by source; referenced/unreferenced uploads.
5. Inventory all environment variables and source/config references. Run repo-wide searches for Neon imports/names, PostgreSQL syntax/types, SQL raw queries, upload URLs, old auth routes, and database maintenance commands. Save paths/results, not secret values or personal data.
6. Freeze a synthetic fixture set for customer/admin, disabled/deleted account, address, wishlist, product tags, order states, expired reservation, COD, Razorpay, webhook replay, return/cancellation, reviews, settings, and uploads.

**Gate 1:** Source backup is restorable; baseline and row/aggregate reconciliation are recorded; no one has changed production data or Neon configuration.

### Phase 2 — Schema, SQL, auth, storage, and deployment contracts

The integration lead resolves and documents these target mappings before parallel work:

- Change Prisma provider to `mysql`; use the Hostinger-confirmed MySQL connection format and supported Prisma version. Confirm pooled/direct URLs are not assumed; document connection limit/pool behavior for the actual host.
- Preserve IDs, unique keys, relationships, and integer-paise money values. Use explicit MySQL charset/collation and case/slug/email comparison behavior; test unique indexes under that collation.
- Replace unsupported PostgreSQL `String[]` tags with a normalized `ProductTag` relation (recommended for indexed/searchable tags) or an explicitly approved MySQL JSON representation with equivalent search semantics. Do not silently drop tags or use a lossy comma-joined field.
- Map `Json` settings to MySQL JSON and validate serialization/null/default behavior. Keep the existing setting keys/value semantics.
- Review all `@db` annotations, index lengths, text lengths, defaults, time zones, `cuid()` IDs, and uniqueness constraints for MySQL limits.
- Preserve order locks, stock non-negativity, retry/idempotency behavior, webhook deduplication, and expiry semantics using MySQL/InnoDB-supported transaction/isolation primitives. PostgreSQL `RETURNING`, `ON CONFLICT`, `ILIKE`, `FOR UPDATE OF`, `SKIP LOCKED`, JSONB functions, casts, arrays, and quoted identifiers must be explicitly replaced or redesigned and concurrency-tested.
- Preserve the existing public image key contract `/api/uploads/{uuid}.{ext}` if practical. Storage contract must identify the durable root, atomic file writes, path traversal protection, upload size/type checks, immutable/public cache headers, private draft authorization, and deploy-safe backups.
- Define the auth contract: one application identity per user; roles and disabled/deleted flags remain app-owned and server-authoritative; account linking only after verified email; define supported password migration vs mandatory reset; session revocation and email OTP/reset semantics; admin bootstrap remains operator-controlled.
- Keep PostgreSQL migrations immutable as provenance. Do not point MySQL Prisma Migrate at PostgreSQL SQL files. Archive old migrations outside the active migration path and create a clean MySQL baseline/history. The active `prisma.config.ts` migration path and provider lock are W0-owned.

**Gate 2:** Contract v1 is frozen. Every agent has a non-overlapping file list and can work in a separate worktree. No open schema or password migration question remains.

### Phase 3 — Parallel implementation

Run W1-W7 concurrently only after Gate 2. W0 reviews contracts but avoids editing worker-owned files until merge. W8 tests against agreed staging resources, not production.

**W0 schema/config work**

- Create MySQL schema and baseline migrations from the current Prisma model plus approved auth/tag changes.
- Preserve the old PostgreSQL migration history in an archive and clearly set the active MySQL migration directory. Verify a fresh empty MySQL database can be created only from the active migration path.
- Update Prisma config/build generation and remove Neon runtime dependencies only when W4/W5 no longer import them. Update `.env.example` with target names and safe placeholders; do not copy actual `.env.local` values.

**W1 commerce SQL port**

- Port queries and transaction semantics in order creation/list/detail, payment retry/verification, Razorpay webhook, order state transitions, service requests, stock reservation/release, expiry, COD, and admin fulfillment.
- Preserve atomic order+inventory behavior and unique idempotency. Test concurrent attempts at final stock, duplicate request keys, duplicate webhooks, and reservation expiry racing with payment.

**W2 catalog/admin SQL port**

- Port catalogue, products/categories, tags, reviews, settings, homepage content, notifications, admin users, and health/status SQL. Preserve server-side admin authorization, page/sort/filter semantics, review eligibility, and active-image reachability.

**W3 account SQL port**

- Port account reads/deletion, owner-scoped addresses, wishlist operations/sync, OTP record operations, and transactional row locks. Preserve account anonymization/retention and customer ownership invariants.

**W4 auth replacement**

- Replace Neon Managed Auth SDK/proxy calls with the approved self-hosted auth adapter on MySQL. Inspect the legacy Prisma auth models against the exact installed Better Auth version and generate/validate the adapter-required schema through W0; do not assume the tables are compatible or active.
- Implement sign-up/sign-in/sign-out/session read, verification OTP, resend, password reset/recovery, disabled/deleted rejection, verified-email gate, role mapping, secure cookies, rate limiting, same-origin/CSRF behavior, and controlled admin bootstrap.
- Deliver the approved user credential transition: supported secure hash import only if verified end-to-end; otherwise expiring reset flow, customer notice, and session invalidation. Do not store plaintext or send passwords.

**W5 storage replacement**

- Replace Neon S3 calls with the approved Hostinger persistent storage implementation. Preserve upload signature/size validation, rate limiting, audit events, DB-backed public references, admin-only draft reads, correct MIME/cache/nosniff headers, and old image URL compatibility during migration.
- Implement a controlled migration reader/copy path for existing Neon Object Storage, Cloudinary, and local images. Do not add a direct public filesystem route that bypasses current reference/admin authorization.

**W6 PostgreSQL-to-MySQL data transfer**

- Build a repeatable, resumable ETL that reads an approved PostgreSQL export and writes to a staging MySQL database using the frozen target schema. Preserve primary keys and FK order; batch safely; report per-table source/target counts, rejected rows, transformed fields, and hashes/aggregate checks without writing private values to logs.
- Transform tags, JSON settings, timestamps, and image URLs explicitly. Maintain order snapshots and payment references exactly. The script must be dry-run by default, require an explicit target-name confirmation, refuse production unless separately enabled by the coordinator, and never delete or mutate the source.
- Copy objects with the same stable key where possible; create a manifest with source, target key, bytes, MIME, and checksum, excluding credentials. Verify every DB-referenced image has a matching target object and every historical image remains retrievable.

**W7 Hostinger operations**

- Prepare staging deploy, build/start commands, supported Node version, Prisma generation/migration execution, env injection, database connection limits, durable upload volume, domain/TLS, health probes, log access, process restart, and manual rollback steps.
- Replace PostgreSQL backup/restore behavior with MySQL dump/restore suitable for this exact Hostinger service. Encrypt off-host copies, define schedule/retention, and perform an isolated restore drill. Keep the old PG scripts available until the final switch and archive them after verification.
- Review unsupported/volatile local-process state: in-memory rate limits/error deduplication, cronless order expiry, and multi-instance semantics. Decide what is acceptable for the Hostinger deployment; do not claim cross-instance guarantees from process-local state.

### Phase 4 — Integration and staging verification

1. Merge branches in order: W0 schema/contract, W1-W3 SQL ports, W4 auth, W5 storage, W6 ETL, W7 deployment; W8 QA tests last against the fully integrated build. Resolve each merge in a dedicated integration branch/worktree.
2. Require targeted ESLint/typecheck from each worker, then run full `pnpm lint`, `pnpm exec tsc --noEmit`, `pnpm test`, Prisma validation, fresh MySQL migration on an empty database, migration status, and a clean production build. Review every generated lockfile/package/schema change.
3. Run all existing unit tests plus MySQL integration tests on the same major/minor MySQL version and collation as Hostinger. No test may silently use PostgreSQL or sample fallback in place of MySQL.
4. Exercise customer/admin workflows: signup, verify, reset, sign-in/out, session expiry/revocation, admin-only routes, account disable/restore/delete, addresses, wishlist merge, catalogue CRUD/search/tags, upload/reorder/remove images, reviews/moderation, notifications/settings, checkout quote, COD, Razorpay success/failure/retry, duplicate webhook, stock contention, expiry/release, cancellation/return, order history, homepage slides, and all policies/routes.
5. Validate security: public signup cannot set admin; protected uploads/drafts require admin; ownership checks remain enforced; secrets absent from bundle/logs; same-origin and CSRF controls; rate-limits behave as designed; SQL is parameterized; file path traversal is rejected; no image route bypasses authorization.
6. Verify operational behavior: `/api/health`, alert delivery, log visibility, restart after process failure, database connection ceiling, upload persistence over a deploy, MySQL backup and isolated restore, and database restore followed by application smoke test.
7. Compare source/target row counts and reconciliation aggregates; compare per-order totals and quantities, inventory, active/admin flags, auth migration counts/status, product tags, settings, and image manifests. Resolve every discrepancy; no unexplained tolerance for orders/payments/users.
8. Run responsive/browser smoke tests for homepage, catalogue, product, search, cart, sign-in, profile, checkout, admin, and error states on target deployment. Verify no horizontal overflow and required controls are keyboard accessible.

**Gate 3:** All tests pass; independent reviewer signs off security and monetary/inventory invariants; data reconciliation has zero unexplained differences; target backup restore passes; user approves cutover window.

### Phase 5 — Production rehearsal and cutover

**Rehearsal (no production writes):** Restore a fresh source backup to staging, run the exact ETL, image copy, auth transition, deploy, data reconciliation, and smoke tests. Record elapsed time, downtime estimate, failure points, and rollback steps. Repeat until the runbook is deterministic.

**Cutover sequence:**

1. Announce maintenance and pause customer/admin writes, payment state mutation, uploads, scheduled/manual operational jobs, and any source DB changes. Keep public behavior read-only or maintenance-only; do not dual-write PostgreSQL and MySQL.
2. Take and verify the final encrypted PostgreSQL backup and final upload inventory. Record source transaction boundary/time and row/aggregate baselines.
3. Export final data, import to production Hostinger MySQL, copy all referenced image assets to the persistent Hostinger store, apply only approved transformations, and run exact reconciliation.
4. Deploy the reviewed release to Hostinger, inject secrets out-of-band, run Prisma migration status and health checks, and smoke-test authentication, public routes, admin authorization, upload reads, catalog reads, checkout test mode, and webhooks with approved sandbox credentials.
5. Switch DNS/traffic after the target passes. Keep maintenance enabled until smoke checks and payment callbacks succeed. Monitor database, app, uploads, email, payments, errors, resource limits, and support channels continuously through the agreed observation window.
6. Keep Neon/PostgreSQL and its final backup intact and read-only during the rollback window. Preserve the old app release and DNS settings. Do not remove source objects or secrets yet.

**Rollback rule:** Before MySQL accepts customer/admin writes, revert traffic to the old app/database if target validation fails. After MySQL accepts writes, do not blindly point back to PostgreSQL: that would lose or fork orders/payments. Keep maintenance on and either fix forward or execute a separately tested reverse-reconciliation plan for every post-cutover mutation. Define who authorizes rollback and the maximum decision window before cutover.

**Gate 4:** Target production stable for the agreed observation period; order/payment/user/image reconciliation complete; scheduled backups running; user signs off. Only then enable normal writes and close the cutover event.

### Phase 6 — Retire Neon and close migration

1. Export a final encrypted archive and verify restore; retain it according to approved legal/accounting/privacy policy.
2. Confirm DNS, app hosting, auth, upload, backups, alerting, emails, payment webhooks, and admin recovery no longer call Neon.
3. Remove Neon variables from Hostinger and local deployment configuration, revoke Neon storage/auth credentials, remove Neon CLI/build coupling, and remove unused Neon packages/code only after repo-wide search and tests confirm no imports.
4. Archive PostgreSQL backup/restore tooling and migration history with clear labels; ensure they cannot run as the active MySQL migration/backup scripts.
5. User/operator—not an agent—confirms Neon billing, export retention, and project deletion. Delete Neon project/object bucket only after written approval and retention checks.
6. Update `PROJECT-CONTEXT.md`, `docs/ARCHITECTURE.md`, `docs/OPERATIONS.md`, `docs/TASKS.md`, `.env.example`, deployment docs, and decision record. Mark only evidence-backed tasks complete.

**Gate 5:** A repo-wide audit finds no runtime Neon dependency or active PostgreSQL requirement; a fresh staging deploy from the final commit succeeds; post-retirement backup restore and disaster recovery instructions are accepted.

## 7. Required Acceptance Tests

### Data/schema

- Empty MySQL database migrates from the active MySQL migration path without PostgreSQL SQL.
- All model counts and agreed aggregates match; preserved IDs/FKs satisfy referential integrity; unique indexes reject duplicates.
- Product tags remain deduplicated and searchable; JSON settings preserve exact supported values; email/slug case behavior is documented and tested.
- Prices and line totals remain integer paise; all historical order snapshots remain unchanged.

### Auth/account

- Existing user records keep identity, role, verified state where valid, disabled/deleted flags, and ownership links.
- Unverified identity cannot link to an existing account; public registration cannot elevate role; disabled/deleted users cannot establish sessions.
- OTP expiration/resend/rate limits, password reset, session invalidation, admin bootstrap, and account deletion branches are tested. Password migration/reset outcome is communicated to users.

### Commerce/concurrency

- Competing purchases for final inventory never oversell; stock cannot go negative; failures roll back partial order/payment/inventory writes.
- Repeated idempotency keys do not create duplicate orders; duplicate Razorpay webhook events do not double-transition or double-adjust stock.
- COD remains unpaid until permitted admin collection; online payment becomes paid only after trusted verification; expired reservations release stock once.
- Order cancellation/return requests remain owner-scoped and admin state transitions preserve audit/history.

### Storage/operations

- Every DB-referenced current and historical image loads; uploads survive application redeploy/restart; invalid type, oversized file, traversal, missing object, and unauthorized draft access fail safely.
- MySQL backup is encrypted and stored off-host; isolated restore reproduces counts and health. Restore operator instructions are tested by someone other than the author.
- Health/alert, email, payment callback, TLS, logs, connection limits, resource alarms, and restart/recovery behavior pass on Hostinger.

## 8. Required Final Audit

Before declaring completion, run and attach the results of:

- `pnpm lint`
- `pnpm exec tsc --noEmit`
- `pnpm test`
- `pnpm exec prisma validate`
- `pnpm exec prisma migrate status` against the intended staging/production target, with secrets hidden
- Fresh empty MySQL migration test
- `pnpm build` on the same runtime/build environment used for Hostinger
- MySQL integration and concurrency suite
- Browser smoke suite and responsive overflow checks
- Source/target reconciliation report and image checksum report
- Backup restore drill and cutover/rollback rehearsal
- Repo-wide searches for `@neon/`, `NEON_`, Neon Object Storage/S3 endpoint names, `provider = "postgresql"`, PostgreSQL-only SQL/types, `pg_dump`, and `pg_restore`. Every remaining match must be either removed or clearly isolated as archived source-history tooling with no active path.

No report may contain credentials, raw user information, password hashes, or complete production URLs. Record unavailable checks as blockers, not as passes.

## 9. Inputs Still Needed From the User

- Exact Hostinger plan name and renewal date; confirmation that Node.js apps are supported on that plan.
- MySQL version/database/connection/backups limits and whether the app can connect to it from the Node runtime.
- Confirmation of persistent file storage capacity/backup behavior for uploaded images.
- Whether a Hostinger SMTP mailbox exists and the verified sender address.
- Approval of self-hosted Better Auth and the customer password-reset policy.
- Expected downtime, backup retention, RPO/RTO, and any legal/accounting retention constraints.
- Approval of any plan upgrade, paid service, or production cutover. No purchase or migration is initiated by this plan.
