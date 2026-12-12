# W0 Integration and MySQL Contract Checklist

## Gate and baseline

- [ ] Gate A Hostinger plan/runtime/MySQL/storage facts confirmed.
- [ ] Gate B Better Auth and customer credential-transition policy approved.
- [ ] Gate C storage, backup, RPO/RTO, and image-source facts approved.
- [x] Existing source commit and checkout status recorded.
- [ ] Baseline build, lint, typecheck, unit tests, Prisma validation, and PostgreSQL
  backup evidence stored privately.
- [x] Prisma schema validation passes.
- [x] Unit tests pass.
- [x] Full lint result recorded: 0 errors, 17 warnings.
- [ ] Baseline typecheck result: currently blocked by worker-owned integration errors:
  - `app/api/account/deletion-otp/route.ts`
  - `app/api/products/[slug]/reviews/route.ts`
- [ ] Baseline build result: blocked by Windows EPERM while Prisma regenerates
  `query_engine-windows.dll.node`; rerun after stopping the locked Node/Prisma process.

## Contract freeze

- [ ] `migration-contract-v1-draft.md` reviewed.
- [ ] Tags representation frozen.
- [ ] StoreSetting JSON semantics frozen.
- [ ] Auth identity/session/verification table contract frozen.
- [ ] Search/collation and unique-index contract frozen.
- [ ] Transaction isolation and lock contract frozen.
- [ ] Image URL/storage contract frozen.
- [ ] Environment names and secret manifest frozen.
- [ ] Contract v1 promoted to frozen status.

## Shared files

- [ ] Create a clean active MySQL migration baseline.
- [ ] Update `prisma/schema.prisma`.
- [ ] Update `prisma.config.ts` and active migration path.
- [ ] Update `lib/prisma.ts`.
- [ ] Update package/lock dependencies.
- [ ] Update `.env.example` without real values.
- [ ] Update root deployment configuration.
- [ ] Update migration and operations documentation.

## Agent isolation

- [ ] Create one worktree/branch per implementation workstream.
- [ ] Enforce one-owner-per-file boundaries.
- [ ] Require each worker to read `docs/ongoing-migration.md` before implementation.
- [ ] Require worker updates after every meaningful change.
- [ ] Reject shared-checkout edits that collide across workstreams.
- [ ] Merge W0 contract first, then W1-W3 SQL ports, W4 auth, W5 storage, W6 ETL,
  W7 operations, and finally W8 QA.

## Integration

- [ ] Targeted lint/typecheck for each worker.
- [ ] Full lint/typecheck/test/Prisma/build pass.
- [ ] Fresh empty MySQL migration pass.
- [ ] Integration and concurrency suite pass.
- [ ] Data and image reconciliation pass.
- [ ] Staging deployment and restore drill pass.
- [ ] Cutover/rollback rehearsal passes.
- [ ] Final Neon/PostgreSQL audit passes before retirement.
