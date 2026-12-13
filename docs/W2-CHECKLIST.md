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
- [x] `pnpm test`: 23/23 pass.
- [ ] `pnpm exec tsc --noEmit`: blocked by W4/Astryx dependency issues outside W2.
- [x] `pnpm lint`: pass with 1 existing countdown-ring warning.
- [ ] `pnpm build`: blocked by sandbox EPERM replacing the Prisma engine DLL.
- [ ] Real MySQL/browser/reconciliation acceptance: blocked by staging target and W8 ownership.
