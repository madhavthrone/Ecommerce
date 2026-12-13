# W2 Catalog/Admin MySQL Checklist

## Implementation

- [x] Remove PostgreSQL-only raw SQL from W2 files.
- [x] Replace raw W2 review/settings/homepage/notification/user queries with Prisma.
- [ ] Replace catalog tag array/GIN filtering with the W0-approved representation. Blocked by W0.
- [x] Use collation-aware portable Prisma search instead of `ILIKE` and `mode: "insensitive"`.
- [x] Replace settings JSONB upsert with Prisma JSON writes.
- [x] Replace review `RETURNING`/upsert SQL with Prisma transactions.
- [x] Replace admin user `ILIKE`, casts, `FOR UPDATE`, and `RETURNING`.
- [x] Replace notification count casts and raw review/request joins where Prisma cannot preserve behavior.
- [x] Preserve server-side admin authorization and W1/W3/W4 boundaries.

## W2 acceptance

- [ ] Category and product CRUD, including at least one image and delete/archive rules.
- [ ] SKU and slug uniqueness under Hostinger collation.
- [ ] Tag create/update/search behavior under the frozen W0 contract.
- [ ] Public catalog/category/product reads. Static and unit checks pass; MySQL staging evidence pending.
- [ ] Review eligibility, submission, moderation, public summaries, and test-review filtering. ORM conversion complete; staging evidence pending.
- [ ] Store-setting round trips and defaults.
- [ ] Admin customer search/pagination/disable/verification/deletion.
- [ ] Admin notification counts and links.
- [ ] Homepage content reads; legacy write route behavior confirmed absent or restored intentionally.
- [ ] No secrets or private customer values appear in logs/tests.
- [ ] Handoff: W8 owns and must approve/transfer MySQL integration and browser test coverage.
- [ ] Handoff: W0 must freeze tags, collation, and JSON settings before final acceptance.
- [x] `pnpm test`: 23 tests passed in the isolated worktree.
- [x] `pnpm lint`: passed with 0 errors and 1 existing React hook warning.
- [x] `pnpm exec tsc --noEmit`: passed after Next route type generation.
- [x] `pnpm build`: completed successfully; database-backed static rendering logged unavailable MySQL.

