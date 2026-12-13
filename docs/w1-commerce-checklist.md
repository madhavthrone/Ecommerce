# W1 Commerce SQL Migration Checklist

## Implementation

- [x] Remove PostgreSQL-only SQL from order creation/list/detail routes.
- [x] Remove PostgreSQL-only SQL from payment creation and verification routes.
- [x] Remove PostgreSQL-only SQL from the Razorpay webhook route.
- [x] Remove PostgreSQL-only SQL from customer and admin order-request routes.
- [x] Remove PostgreSQL-only SQL from admin order transitions.
- [x] Replace reservation expiry and stock restoration with portable transactions.
- [x] Preserve idempotency keys and duplicate-order behavior.
- [x] Preserve duplicate-webhook behavior.
- [x] Preserve COD and Razorpay state transitions.
- [x] Preserve owner-scoped order reads and mutations.

## Concurrency

- [ ] Final-stock purchase attempts cannot oversell.
- [ ] Stock decrements are conditional and atomic.
- [ ] Stock restoration is not duplicated.
- [ ] Repeated idempotency keys do not create duplicate orders.
- [ ] Duplicate Razorpay webhooks do not change stock or state twice.
- [ ] Reservation expiry races with payment verification.
- [ ] Expired unpaid orders release stock exactly once.
- [ ] Cancellation/return decisions are reviewed once.

## Verification

- [x] `pnpm test`
- [x] `pnpm lint`
- [ ] `pnpm exec tsc --noEmit` (blocked by W3-owned `app/api/wishlist/sync/route.ts`)
- [ ] `pnpm build` (blocked by current typecheck and/or Windows runtime locks)
- [x] Residual W1 search for PostgreSQL-only SQL
- [ ] MySQL integration suite against Hostinger-major/minor version
- [ ] MySQL fresh-migration test
- [ ] MySQL concurrency suite
- [ ] Source/target commerce reconciliation

## Blockers

- Hostinger/MySQL target not confirmed.
- Frozen W0 schema contract not available.
- Synthetic MySQL integration database not configured.
