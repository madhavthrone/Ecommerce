# W8 QA and Release Checklist

## Static and unit verification

- [x] Migration residual search test
- [x] W6 export/apply safety test
- [x] W7 backup/restore safety test
- [x] Synthetic W6 export validation and resumability test
- [ ] Account/address/wishlist scenario coverage
- [ ] Commerce/concurrency scenario coverage owned or handed off to W1/W8
- [ ] Catalog/review scenario coverage owned or handed off to W2/W8

## Integration and browser verification

- [ ] Fresh empty MySQL migration
- [ ] Prisma migration status against staging
- [ ] MySQL integration suite
- [ ] Final inventory no-oversell concurrency test
- [ ] Duplicate idempotency-key test
- [ ] Duplicate Razorpay webhook test
- [ ] Address limit concurrency test
- [ ] Wishlist duplicate/sync test
- [ ] OTP expiry/resend/replay test
- [ ] Responsive browser smoke at narrow and desktop widths
- [ ] Browser keyboard/focus and no-horizontal-overflow check
- [ ] Source/target reconciliation and image manifest
- [ ] Backup restore and cutover/rollback rehearsal

## Required commands

- [x] `pnpm test` — pass, 61 tests on integrated main
- [x] `pnpm exec tsc --noEmit` — pass on integrated main
- [x] `pnpm lint` — pass, 0 errors and 5 warnings
- [x] `pnpm exec prisma validate` — pass on integrated MySQL schema; does not verify live connectivity
- [x] `pnpm build` — pass; database-backed rendering logged unavailable MySQL
- [x] Residual Neon/PostgreSQL audit — no references in active app/config; PostgreSQL references remain only in the isolated W6 source-transfer tool
