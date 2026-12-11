# Pre-launch checklist

This checklist is a release gate, not evidence that the items are already complete. Check an item only after verification in the intended environment.

## Product and content

- [ ] Store identity, contact details, and brand assets are approved.
- [ ] Product names, descriptions, prices, MRP, stock, and category assignments are verified.
- [ ] Product imagery is owned or licensed, optimized, and has useful alternative text.
- [ ] No copied branding, text, or imagery from the reference site is present.
- [ ] No fake reviews, customer counts, certifications, or delivery claims are presented as real.
- [ ] Privacy, terms, shipping, cancellation, returns/refunds, and contact policies are approved and published.

## Shopping experience

- [ ] Homepage, category, product, search, cart, checkout, and confirmation flows work.
- [ ] Category structure has no subcategories.
- [ ] Cart persists according to the chosen guest/account policy and recalculates correctly.
- [ ] Invalid forms, empty search/cart, unavailable products, and errors have clear states.
- [ ] Customer can complete an order using the approved payment/fulfillment method.
- [ ] Order lookup does not expose customer data through a guessable identifier.

## Admin and security

- [ ] Admin access is provisioned securely; no default/public admin credentials remain.
- [ ] Public registration cannot assign admin roles; the first-admin bootstrap and later invitation process are tested and auditable.
- [ ] Authorization is enforced on every protected server operation.
- [ ] Inputs are validated server-side; errors do not disclose secrets or internals.
- [ ] Prices, discounts, stock, and payment status are never trusted from the browser.
- [ ] Order creation and stock updates handle retries/concurrency safely.
- [ ] Payment signatures and webhooks are verified and idempotent if online payment is enabled.
- [ ] Secrets are only present in the deployment secret store/environment, not committed or client-exposed.
- [ ] Rate limits, logging, privacy handling, and data retention are reviewed.

## Quality and performance

- [ ] `pnpm lint` passes.
- [ ] `pnpm build` passes.
- [ ] Targeted tests pass for cart math, checkout validation, inventory, authorization, and payment flow as applicable.
- [ ] Mobile, tablet, and desktop layouts are manually or automatically checked.
- [ ] Keyboard and screen-reader-relevant semantics are reviewed.
- [ ] Images and fonts are optimized; metadata and not-found behavior are correct.
- [ ] Performance is measured with representative content and deployment configuration.
- [ ] Expected peak concurrency has been estimated and critical paths load-tested appropriately.

## Operations

- [ ] Production host, domain, TLS, and environment variables are configured.
- [ ] Scheduled off-host backups, managed snapshots/PITR, and restoration procedure are verified in the selected production environment (local operator commands are documented in `docs/OPERATIONS.md`).
- [ ] Monitoring, error reporting, uptime checks, and alert ownership are configured in the selected production environment (server alert hook is implemented; destination is not configured).
- [ ] Payment and shipping integrations are sandbox-tested before any live enablement.
- [ ] Rollback and incident contact procedures are known.
- [ ] Production smoke test and order reconciliation process are documented.

## Release status

- **Current status:** Not production-ready. The workspace is a starter application and the commerce functionality has not yet been implemented.
- **Release owner/date:** To be assigned.
