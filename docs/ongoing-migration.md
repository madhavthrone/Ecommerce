# Ongoing migration coordination

## Public product ratings

- **Change:** Product detail pages now compute and display the average and count only from approved, non-test `ProductReview` records. The same summary is reused by the reviews API and Product JSON-LD.
- **Preserved behavior:** Pending, rejected, test, and customer-identity data are not included in public aggregates.
- **Validation pending:** Live database rating aggregation and browser positioning require a reachable MySQL database and local deployment.

## Razorpay status

- **Credential support:** Server configuration accepts both `rzp_test_*` and `rzp_live_*` key IDs, requires server-only key and webhook secrets, and never sends secrets to the browser.
- **Customer fallback:** Checkout and order retry surfaces now distinguish setup loading, unavailable payments, checkout cancellation, payment failure, verification failure, and unpaid-order state.
- **Local evidence:** `.env.local` contains a test key ID and the three required credential names, but the actual values were not read or printed. Live provider verification is pending real-key, webhook, database, and browser evidence.

## Hostinger-native email and image storage

- **Status:** W4-W5 changes are integrated on `main`.
- **Implemented here:** Verification, administrator 2FA, account-deletion, and password-reset email use the SMTP delivery helper. Admin uploads use the Hostinger-compatible persistent filesystem; active Cloudinary upload calls were removed by the existing decision. Local development email capture remains available when SMTP credentials are absent.
- **OTP email presentation:** Account verification, administrator two-factor authentication, and account-deletion codes use a branded, responsive HTML email with a matching plain-text version. Local development captures use the same template. Code expiry and verification behavior are unchanged.
- **Parallel change preserved:** The production Tailwind PostCSS change also updates `next.config.ts`, `package.json`, and adds `postcss.config.mjs`; it is documented below and was not reverted.
- **Local reset-link handling:** Password-reset URLs are written only to the ignored `.local-mail/` capture file during local development; tokens are not printed to logs.
- **Validation:** The integrated app type-checks and its 54-test suite passed before W6-W8 tests were merged. Lint passes with five existing warnings. Live SMTP, database-backed upload, and signed-in browser checks remain unverified.
- **Legacy media:** No database or product data was inspected or changed. Existing image URLs were not converted; verify referenced Cloudinary media in staging before retirement.
- **Environment:** W0 still owns removal of legacy Cloudinary names from `.env.example`; `HOSTINGER_UPLOAD_DIR` remains the persistent storage setting. SMTP and storage values remain user-owned. Do not copy values from local environment files.
- **Configuration remains user-owned:** Create a Hostinger mailbox and set the SMTP and persistent upload-directory values in the Hostinger app environment. No live provider was called during integration.

## Hostinger MySQL compatibility

- **Implemented:** The W0 MySQL schema/provider changes and workstream SQL ports are integrated. Prisma schema validation passes.
- **Not verified:** The configured MySQL server was unreachable during local production-build rendering. No live schema, customer rows, or credentials were inspected or changed.
- **Remaining W0/W8 gates:** Confirm the exact Hostinger MySQL version/collation and fresh-database baseline on disposable staging; verify table mappings, tags/JSON behavior, catalogue/settings/reels reads, and migration status there. Do not drop or re-import existing tables.

## Production CSS compilation

- **Root cause:** Commit `46379a6` switched `pnpm build` to `next build --webpack`, while the only Tailwind compiler was the Turbopack-only loader. Webpack therefore emitted CSS files without generated utilities, breaking layout and responsive styles throughout the storefront.
- **Fix:** Replaced the Turbopack-only loader with the Tailwind PostCSS plugin and `postcss.config.mjs`. Local production CSS and browser checks now confirm grid, screen-reader-only, responsive visibility, and map sizing utilities are emitted and applied. Deployment must be rebuilt to update the live site.

## W4 administrator email 2FA

- **Status:** Integrated on `main`; existing unrelated worktree edits were preserved.
- **Enforcement:** The admin layout renders the email-OTP gate until the current authenticated Better Auth session is verified. Shared `requireAdmin` now enforces the same gate for every admin API; `/api/admin/two-factor` uses identity-and-role authorization only so it can issue and verify the challenge.
- **Session behavior:** The signed `HttpOnly`, `SameSite=Lax` assertion contains the admin user ID and Better Auth session ID. It remains valid for that session and cannot authorize a different login; the normal auth session is checked on every page/API request. OTP identifiers and HMACs are also bound to the current session. Codes remain one-time and expire after five minutes; the gate allows a replacement code within the existing send rate limit.
- **Validation:** `pnpm test` passed 54/54 before W6-W8 tests were integrated. TypeScript, lint, and Prisma validation pass. Local production build completes but cannot verify database-backed rendering while MySQL is unreachable. SMTP delivery and signed-in browser verification are pending; W8 owns session-bound 2FA integration coverage.

## W6-W8 transfer, operations, and QA

- **Status:** W6-W8 scripts, runbook, checklists, and synthetic tests are integrated on `main`.
- **W6 safeguards:** Import batches send SQL through stdin, not process arguments; row-bearing importer stderr is suppressed. Missing required export tables invalidate validation. The default `migration-export/` path is Git-ignored. Import remains explicitly target-confirmed and production-disabled.
- **W7 operations:** Separate MySQL backup/restore scripts and a staging-only Hostinger runbook are available. No backup, restore, export, import, reconciliation, or live database command was run.
- **W8 evidence:** The W6-W8 worktree suite passed 30/30; the focused W6-W8 safety suite passed 7/7. Live MySQL/PostgreSQL fixtures, backup/restore rehearsal, browser checks, concurrency tests, and source/target reconciliation remain blocked on approved staging resources.
- **Integrated local checks:** `pnpm test` passed 61/61; `pnpm exec tsc --noEmit`, `pnpm lint`, `pnpm exec prisma validate`, and `pnpm build` exited successfully. Lint reports five warnings. Build output shows the configured MySQL server is unreachable during database-backed rendering, so this is not live DB verification.
- **Data handling:** No real customer, product, order, payment, or database data was read, transferred, or copied during integration.

## Review information and homepage preview

- **Admin review details:** The review-list API now includes the linked product ID, SKU, category, and first image; admin cards show those details and link to product editing. Test-flagged reviews are visibly marked.
- **Homepage behavior:** The homepage review carousel no longer queries or displays customer reviews. It uses three static preview cards with clear “demo / not customer feedback” labels and illustrative-rating disclosure; actual customer reviews remain on product pages.
- **History check:** Earlier carousel commits used database reviews; no static sample-card copy was found to extract.
- **Validation:** Focused ESLint and `pnpm exec tsc --noEmit` passed; `pnpm test` passed 66/66; `git diff --check` passed. Browser reload timed out. The production build was not retried because Prisma Client generation previously failed with a sandbox EPERM on the query-engine rename.
- **W8 handoff:** Add focused tests for the static-only homepage carousel/disclosures and admin product-detail response shape; W8 owns integration-test changes.
