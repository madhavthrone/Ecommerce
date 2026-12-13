# W3 Account SQL Migration Checklist

## Implementation

- [x] Account reads no longer use PostgreSQL-specific raw SQL.
- [x] Account deletion OTP lookup no longer uses raw SQL.
- [x] Address list/create/delete use owner-scoped Prisma operations.
- [x] Wishlist list/add/remove/sync use Prisma operations.
- [x] Last-active-admin protection is provider-neutral.
- [x] Account anonymization/deletion preserve order history and ownership invariants.
- [x] Serializable transactions cover deletion OTP and address/wishlist mutations.

## Concurrency and ownership

- [ ] Three-address limit holds under concurrent create attempts.
- [ ] Address delete/list operations remain owner-scoped.
- [ ] Wishlist sync cannot insert inactive or nonexistent products.
- [ ] Wishlist duplicates remain unique.
- [ ] Deletion OTP is consumed once and replay is rejected.
- [ ] OTP expiry/resend/rate limits remain enforced.
- [ ] Last active administrator cannot be deleted.

## Verification

- [x] `pnpm test` — 24 tests passed.
- [x] `pnpm exec tsc --noEmit` — passed after fixing the W3 transaction call.
- [x] `pnpm lint` — passed with 0 errors and 17 existing warnings.
- [ ] `pnpm build` — blocked twice by Windows `EPERM` replacing the Prisma
  `query_engine-windows.dll.node` file; no W3 application-code build error was reached.
- [x] Residual W3 search for `$queryRaw`, `$executeRaw`, `FOR UPDATE`, `NOW()`,
  `ON CONFLICT`, `WITH ... VALUES`, PostgreSQL JSON functions, and quoted identifiers.
- [ ] MySQL integration suite for account/address/wishlist/OTP behavior.
- [ ] Account/address/wishlist/source-target reconciliation.

## Blockers

- W0 MySQL schema contract and active migration not frozen.
- Hostinger/MySQL staging database and exact collation not available.
- W4 auth identity/session/verification contract not available.
- [ ] Handoff: W8 owns MySQL concurrency and replay tests.
- [x] Missing W3 wishlist Prisma import corrected.
- [x] `pnpm test`: 23 tests passed in the isolated worktree.
- [x] `pnpm lint`: passed with 0 errors and 1 existing React hook warning.
- [x] `pnpm exec tsc --noEmit`: passed after Next route type generation.
- [ ] `pnpm build`: blocked by Windows EPERM replacing the Prisma query-engine DLL.
