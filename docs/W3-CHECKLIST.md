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

- [x] Three-address limit is enforced in code.
- [x] Address delete/list operations remain owner-scoped.
- [x] Wishlist sync filters inactive/nonexistent products.
- [x] Wishlist duplicates use `skipDuplicates: true`.
- [ ] Deletion OTP is consumed once and replay is rejected.
- [ ] OTP expiry/resend/rate limits remain enforced.
- [x] Last active administrator cannot be deleted.

## Verification

- [x] `pnpm test` — 29/29 pass in the integrated checkout.
- [x] `pnpm exec tsc --noEmit` — pass.
- [x] `pnpm lint` — pass with 1 existing countdown-ring warning.
- [x] `pnpm build` — pass.
- [x] Residual W3 search for `$queryRaw`, `$executeRaw`, `FOR UPDATE`, `NOW()`,
  `ON CONFLICT`, `WITH ... VALUES`, PostgreSQL JSON functions, and quoted identifiers.
- [ ] MySQL integration suite for account/address/wishlist/OTP behavior. Blocked by staging.
- [ ] Account/address/wishlist/source-target reconciliation. No production data and staging database are required.

## Blockers

- Hostinger/MySQL staging database and exact collation are not available.
