# Active tasks and roadmap

This is the working checklist. Keep it synchronized with the implementation and [PROJECT-CONTEXT.md](../PROJECT-CONTEXT.md). A task is complete only when the change exists and its stated validation has passed. Do not check off unimplemented plans.

## Current status

- **Current milestone:** Phase 5 — storefront, catalogue/admin, review moderation, and payment foundations are implemented; authenticated COD/admin flows, Razorpay sandbox verification, and accessibility checks remain.
- **Customer accounts:** Admin list, verification OTP resend, disable/restore with session revocation, guarded deletion, and self-service deletion are implemented. Accounts with orders are anonymized while order records remain; signed-in browser verification is still pending.
- **Application implementation:** All active categories and products from the local sample catalogue are temporarily visible in public catalogue, search, wishlist, and checkout flows while sample data is being cleaned up. The configured database currently exposes 19 illustrative products across five categories; no records were deleted. Demo products are labelled `TEST`; the intended store focus remains japa malas. Once the user removes legacy sample data, reapply mala-only public and order scoping. Remaining implemented features are summarized in [PROJECT-CONTEXT.md](../PROJECT-CONTEXT.md).
- **Documentation baseline:** Includes project requirements, AI instructions, architecture, design direction, roadmap, reference repositories, and launch checks.
- **Blocking business decisions:** Verified product details/prices/imagery, official brand identity (Morrow is temporary), social URLs, approved posts/photos, email delivery provider, shipping/returns policy, and hosted database/deployment provider.
- **Delivery-related pending:** Pincode serviceability/ETA is not enabled until shipping coverage and provider rules are approved; back-in-stock delivery is not enabled until an email provider and consent/retention policy are selected.

## Phase 0 — Project understanding and docs

- [x] Record verified current stack and existing commands.
- [x] Define product scope, constraints, architecture proposal, and phased delivery.
- [x] Establish AI workflow and design/styling guidance.

## Phase 1 — Storefront foundation and UI

- [ ] Confirm brand name, logo, product type/content, and imagery rights.
- [x] Inspect starter page, layout, global styles, and project configuration before changing UI.
- [x] Define a responsive design system using Tailwind, Astryx neutral theme, and CSS custom properties.
- [x] Build shared site header, navigation, search entry point, footer, and concept-store announcement.
- [x] Create labeled sample categories/products with local placeholder illustrations and no subcategories.
- [x] Build homepage sections for hero carousel, categories, and featured products using original styling/assets.
- [x] Add an admin-managed, image-only homepage carousel with slide ordering, alt text, visibility controls, and a limit of eight slides.
- [x] Add static, code-owned homepage introduction, feature, and editorial sections with responsive layouts and reduced-motion-aware bead illustrations.
- [x] Add five-second carousel autoplay with play/pause, previous/next controls, keyboard navigation, and reduced-motion handling.
- [x] Add a mobile-safe floating social dock outside admin routes; keep controls visibly unavailable until official profile URLs are supplied.
- [x] Remove the app-wide route skeleton; stream home product carousels separately without carousel placeholders, retaining product-specific skeletons and lazy-loaded product images.
- [x] Build category listing, search results, and empty states.
- [x] Add footer-linked draft pages for privacy, shipping, returns/refunds, and terms; flag unknown legal and business details for confirmation.
- [x] Add a responsive dark-green category bar below the header on non-home pages, with a Show all categories link and a responsive `/categories` directory.
- [x] Build product detail page with availability and quantity/add-to-cart affordances.
- [x] Support safe basic Markdown in product descriptions, with an admin Write/Preview toggle and smaller description typography on detail and quick-view pages.
- [x] Refresh product details with a structured price/purchase layout, shared shipping and returns/replacement policy accordions, and an honest empty reviews state.
- [x] Put wishlist/share actions on the product image, add thumbnail gallery zoom with pointer magnification, compact Add to bag/Buy now actions, and use `/product/{sku}` with legacy slug redirects.
- [x] Place product thumbnails beside the main image on desktop and switch the image on thumbnail hover; retain click/touch support.
- [x] Remove the main image index/count and place previous/next controls at the image's bottom-right.
- [x] Center the product zoom and quick-view dialogs on a light neutral surface, remove the visible zoom hint, and show low-stock quantities (1–5 remaining) on product cards and product details.
- [x] Use a near-opaque blurred sticky header and a shorter, evenly spaced category strip with a bottom border.
- [x] Add debounced image-led search suggestions with a link to the dedicated results page, responsive wrapping price/availability filters and sorting, product quick view, and mini-cart drawer.
- [x] Improve search field surfaces, selected suggestion background/border, and sort-select hover/focus states.
- [x] Remove the TEST pill from product cards while keeping demo data clearly identified in project documentation and test-review labels.
- [x] Add mobile-first price/in-stock filter chips, active-filter count, clear action, URL synchronization, and browser back/forward restoration.
- [x] Add reduced-motion-aware desktop second-image crossfade on product cards while retaining manual gallery controls.
- [x] Show sample-policy free-delivery progress in the bag and mini-cart; current catalogue prices are re-read for the drawer estimate.
- [x] Support guest-local wishlists and idempotent, server-validated merge into the signed-in customer wishlist.
- [x] Add product-card galleries/borders, scroll reveal animations, mobile sticky add-to-bag, recently viewed products, and related recommendations.
- [x] Add subtle perspective and depth to scroll reveals, with a lightly tilted, shadowed 3D bead illustration and a reduced-motion-aware hover response.
- [ ] Add homepage motion enhancements: masked intro, carousel progress/parallax, in-view 3D mala scenes, card tilt/drag, CTA scroll effect, and reduced-motion fallbacks (targeted typecheck/lint/tests pass; production build is blocked by sandbox junction permissions).
- [x] Add product image swipe/zoom transitions, complementary collection suggestions, animated cart drawer/add confirmation, skeletons, and reduced-motion-aware empty/error/CTA feedback.
- [x] Show all active products in category-specific homepage carousels and use a compact horizontally scrollable category strip.
- [ ] Reapply japa-mala-only catalogue, wishlist, checkout, and order scoping after the user removes legacy sample categories/products.
- [x] Keep Google ratings hidden; add verified-order onsite reviews with administrator moderation and TEST labels for test records.
- [x] Replace review-rating dropdown with a keyboard-accessible five-star selector that previews gold stars on hover and commits the clicked rating.
- [x] Remove the TEST pill from admin review cards while retaining the test-data toggle and public test-review label.
- [x] Add social footer placeholders; defer real URLs and story/photo posts until original approved content is supplied.
- [x] Bound catalogue-list image reads to four images per product.
- [x] Improve product-card quick view and show in-cart quantity controls beside Add to bag.
- [x] Remove the redundant category chip from product cards while retaining category labels on product pages and navigation.
- [x] Add wishlist sprinkle and cart/quantity micro-interactions.
- [x] Position the shopping-bag item count at the top-right of its icon.
- [x] Polish the admin orders page with order metrics, status filters, search, compact status indicators, expandable customer/item/total details, and explicit confirmation before cancelling unpaid orders.
- [x] Add responsive profile, sign-in, and sign-up screens; connect email/password forms to Better Auth.
- [x] Use mobile-first base layouts and larger-screen breakpoints for the pages implemented.
- [x] Browser-check the compact layout at 619 CSS px across home, category, product, search, and cart routes; verify navigation and no horizontal overflow.
- [x] Browser-check the hero carousel at 484px and 819px CSS widths: one slide fills the scroller, next advances one full slide, and profile/auth routes render without horizontal overflow.
- [x] Browser-check 17 public routes at 320px, 374-376px, and 768px CSS widths; verify category strip visibility, responsive category limits, and no document-level horizontal scrolling.
- [ ] Verify layouts at 320px, exactly 774px, and desktop widths; complete keyboard/accessibility checks.
- [x] Run `pnpm build` and `pnpm exec tsc --noEmit`.
- [x] Resolve existing `pnpm lint` errors in `components/admin/admin-order-manager.tsx`, `components/admin/product-edit-form.tsx`, `components/store/checkout-view.tsx`, and unused import warning in `app/api/admin/categories/route.ts`; full `pnpm lint` passes with zero errors/warnings.

## Phase 2 — Shopping flow

- [x] Choose browser-local cart persistence for the frontend-only prototype.
- [x] Implement add/update/remove cart items and refresh persistence.
- [x] Keep cart product resolution independent of quantity changes so quantity controls update optimistically without re-fetching product details.
- [x] Add mini-cart drawer with add, remove, and full-bag review actions.
- [x] Implement validated checkout form and server-priced order review.
- [x] Show a progress bar on cart and checkout for Cart → Address → Confirm your order, with address validation and an editable confirmation step before placing the order.
- [x] Implement COD/manual order confirmation without misrepresenting payment as collected.
- [x] Show an order-confirmation loading screen for at least 1.5 seconds followed by an animated success screen after COD placement or verified online payment; offer Home and Order details actions and redirect to order details after three minutes.
- [x] Add focused unit tests (`pnpm test` via `node --test`) for product/category/order validation, shipping calculations, versioned browser storage, and timeout/retry fetch helpers.
- [ ] Verify out-of-stock, quantity limits, empty cart, and invalid form cases.

## Phase 3 — Data and backend

- [x] Approve the local backend foundation: Next.js Route Handlers, PostgreSQL + Prisma, Better Auth, and Zod. Hosting/database provider remains unselected.
- [x] Define auth, category, product, and product-image persistence schema and generate the initial migration.
- [x] Configure a local PostgreSQL database and apply the initial migration.
- [x] Add public category/product read APIs with active-state filtering, search, and pagination.
- [x] Add optional normalized product tags with comma-separated admin entry, search matching, and product metadata keywords.
- [x] Add server-validated category/product management APIs and private admin UI.
- [x] Switch storefront, category, product, search, header, and footer catalogue reads to the shared server-side database adapter; retain samples only when database configuration is absent.
- [x] Define order/order-item schema and transactional, server-authoritative order creation.
- [x] Add a guarded local sample-catalog seed script.
- [x] Recompute prices and totals on the server; enforce stock invariants transactionally.
- [x] Add account-backed wishlist model, migration, and customer-owned APIs; apply migration to verified localhost.
- [x] Add authenticated, owner-scoped order history and order detail/status reads.
- [x] Show square product-image snapshots in customer order history, customer order details, and admin order details.
- [x] Add server-validated cash-on-delivery orders, with COD disabled by default and administrator confirmation before treating collected cash as paid.
- [x] Add customer payment retry for pending Razorpay orders; expire unpaid reservations, cancel orders, and release stock after the reservation window.
- [x] Add owner-scoped cancellation and return requests with required reasons, optional customer details/questions, and administrator review.
- [x] Persist a dedicated fulfilment timestamp so payment updates do not extend the configured return window.
- [x] Add up to three saved customer delivery addresses with owner-scoped APIs and selectable address cards in checkout.
- [x] Add product-review persistence, server-side completed-order eligibility, moderation APIs, and validation tests.
- [ ] Add tests for order creation, price calculation, and inventory edge cases.

## Phase 4 — Authentication and admin

- [x] Confirm account policy: guests may browse; an account is required to purchase.
- [x] Select email/password authentication with Better Auth for the initial local foundation.
- [x] Add six-digit OTP verification using Resend when fully configured, with ignored `.local-mail/` capture as a development fallback; never log OTP values.
- [x] Enter verification codes in six sequential digit fields with auto-advance, paste, and keyboard navigation.
- [x] Let customers create/sign in to unverified accounts, use a dedicated `/verify-email` page immediately or later from their profile/checkout, and enforce verified email at checkout and customer order APIs.
- [x] Add a protected, searchable customer list with verification-code resend, account disable/restore, and hard-delete confirmation.
- [x] Add customer self-service account deletion; revoke sessions and remove profile/auth data, anonymizing personal order/service-request details when order history exists.
- [ ] Browser-verify admin customer actions, disabled sign-in rejection, verification delivery/local capture, and both account-deletion branches with test accounts.
- [ ] Configure Resend with an approved verified sender address and production secrets; configure password recovery before production account use.
- [ ] Select a notification policy before promising back-in-stock notifications.
- [x] Add persistent user/profile data and server-side sign-in/sign-out flows; passwords are handled by Better Auth and public signup cannot set roles.
- [x] Enforce admin authorization server-side on the protected admin page and all admin APIs.
- [x] Select restricted operator-run promotion of an already verified account as the initial admin bootstrap; later invitations remain future work.
- [x] Validate the admin promotion command against a local PostgreSQL database.
- [x] Add category/product creation, product price/stock fields, draft/publish controls, and local image upload with cumulative multi-batch selection.
- [x] Add responsive admin sidebar/header entry, category image management with square presentation, and a dedicated multi-image product creation page.
- [x] Require unique product SKUs, show price/MRP as rupees, require at least one product image, and display product/category images in square 1:1 frames filled without inset padding.
- [x] Show selected product images in a horizontal, drag-reorderable thumbnail row with corner removal and accessible reorder controls.
- [x] Use `/product/{sku}` product URLs; redirect legacy root-level and `/products/{slug}` product URLs.
- [x] Replace the header category dropdown and Shop all link with a compact non-home category bar and an all-categories directory.
- [x] Resolve cart product details from the current public catalogue rather than hardcoded products.
- [x] Smoke-check public home/catalogue responses and confirm an unauthenticated category mutation is rejected.
- [x] Add product search, category/status filters, top-of-list quantity-per-page control (8/16/24/48) with numbered navigation and result ranges, quick edits, dedicated product editing, and lifecycle actions.
- [x] Apply shared numbered pagination, range summaries, and 10/25/50/100 page sizes to admin product, category, customer, order, review, request, and notification lists; render customer accounts in a responsive table.
- [x] Add admin order/review pending-count badges, an admin-only notification dropdown, and a notifications inbox backed by current pending records.
- [x] Add a protected Store settings page with COD and return-window controls backed by a generic persisted key/value setting model; record setting changes in the admin audit log.
- [x] Keep the protected Homepage content page limited to managing image-carousel slides; homepage feature sections remain static.
- [x] Keep homepage editing responsive while typing, validate carousel alt text before saving, and explain that uploads require the local development server.
- [x] Prioritize admin navigation and anchor Store settings at the bottom of the sidebar.
- [x] Include actionable orders, reviews, and customer service requests in admin badges and notifications.
- [x] Replace storefront chrome on admin routes with a single admin header containing the brand, storefront link, and notification dropdown.
- [x] Keep unpaid online-payment orders out of fulfilment operations while they remain retryable; expired orders are cancelled and release reserved stock.
- [x] Move category creation to `/admin/categories/new` and add a sidebar New dropdown for Product and Category.
- [x] Keep the storefront product grid single-column on mobile and progressively expand to a five-column maximum on wide screens.
- [x] Verify mobile product-grid layout and remove horizontal overflow at narrow widths.
- [ ] Complete signed-in admin browser flow for category upload, multi-image product creation, publish, and storefront display.
- [ ] Browser-verify category creation, product filters/pagination, and product/category update and delete flows while signed in as admin.
- [ ] Add full inventory and order-management workflows.
- [x] Add admin order listing and guarded payment/fulfilment transitions for the currently supported order states.
- [x] Add protected admin review moderation and public approved-review display.
- [x] Add server-validated COD payment/fulfilment transitions and administrator confirmation of collected cash; carrier tracking remains unavailable until fulfillment integration exists.
- [ ] Verify invalid product/category state-transition cases.

## Phase 5 — Payments and shipping (approval required)

- [x] Add optional, admin-controlled COD; keep it disabled by default and require administrator confirmation before marking COD funds as received.
- [ ] Confirm online payment methods/provider for production.
- [ ] Confirm shipping coverage, fulfillment process, and provider.
- [ ] Choose approved shipping rules/provider before enabling pincode serviceability or estimated delivery dates.
- [ ] Set up sandbox credentials securely outside source control.
- [x] Implement Razorpay checkout, server-side payment verification, and webhook handlers with guarded order/payment states; production provider mode remains unconfirmed.
- [x] Surface sanitized Razorpay provider error codes and safe setup/retry guidance when checkout preparation fails; never return credentials or raw provider payloads.
- [x] Implement idempotent webhook handling; sandbox replay and transition tests remain pending.
- [ ] Test success, failure, cancellation, duplicate webhook, and refund/manual handling.
- [ ] Obtain explicit approval before enabling live services or incurring costs.

## Phase 6 — Launch readiness

- [ ] Complete the relevant checklist in [LAUNCH-CHECKLIST.md](./LAUNCH-CHECKLIST.md).
- [ ] Test realistic peak concurrency, not only daily visitor totals.
- [ ] Verify production environment variables, database backups, monitoring, and recovery.
- [ ] Confirm privacy, terms, shipping, cancellation, return/refund, and contact policies.
- [ ] Confirm domain, deployment target, and production rollout/rollback procedure.
- [ ] Only claim production readiness after critical journeys and operational checks pass.

## Production-readiness backlog (from the supplied checklist)

Do not enable paid/live services or publish policy claims without explicit approval and confirmed business details. Items marked complete above are implemented foundations, not proof of launch readiness.

### P0 — Money, identity, and inventory

- [ ] Run sandbox end-to-end tests for checkout, payment success/failure/timeout, duplicate submissions, webhook replay, and simultaneous purchase of the last item.
- [ ] Add automated tests for server pricing, shipping thresholds, stock reservation/release, idempotency, and payment/order-state transitions.
- [ ] Configure production email verification and password recovery; verify session expiry, logout-all-devices, and multi-tab auth synchronization.
- [ ] Replace process-local rate limits with a distributed/deployment-aware limiter for auth, order, payment, search, and upload endpoints.
- [ ] Verify CSP, HTTPS, production CORS, CSRF/origin controls, server-side authorization, and customer-data access before deployment.

### P1 — Input, networking, state, and uploads

- [ ] Add API contract tests for empty, whitespace-only, malformed, boundary, and unauthorized inputs; confirm errors are consistent and non-sensitive.
- [ ] Test offline/network timeout and retry behavior for checkout and uploads; ensure retries cannot duplicate orders or payments.
- [ ] Test local storage unavailable/quota/corrupt-data behavior, cart expiry/stale products, cross-tab updates, and user-state cleanup on logout.
- [ ] Verify stale search request cancellation, filter combinations, URL restoration, empty/error/retry states, and no duplicate infinite-scroll products.
- [ ] Add upload progress/retry; decide persistent image storage, compression, unused-file cleanup, and broken-image fallbacks.
- [ ] Validate file byte signatures and server-side size/count limits for every upload path.

### P2 — Admin and customer experience

- [ ] Complete signed-in browser verification of admin product/category create, edit, publish/archive, deletion guards, stock changes, and order transitions.
- [ ] Add audited admin activity for price, inventory, and product/order lifecycle changes.
- [ ] Audit keyboard/screen-reader labels, focus visibility, contrast, touch targets, dialog focus trapping, Escape handling, and background scroll locking.
- [ ] Verify loading, empty, error, retry, and success states for all API-driven account, wishlist, checkout, payment, order, and admin actions.
- [ ] Verify review eligibility, moderation and test-data labelling against a signed-in customer/admin session.
- [ ] Supply official social URLs and approved original story/photo assets before publishing those sections.
- [ ] Decide whether coupons, variants, delivery estimates, and personalized/frequently-bought-together recommendations are in scope.
- [ ] Add unsaved-change handling and accessible notifications for important admin edits.

### P3 — Operations, performance, and launch

- [ ] Select hosting, database, and persistent-image providers; document environment separation, secrets, migrations, backup/restore, and rollback.
- [ ] Add health checks, centralized exception/latency monitoring, failed-payment/upload alerts, dependency scanning, and load tests at expected peak concurrency.
- [ ] Verify indexing/query performance, caching, response compression, font/image performance, and Core Web Vitals with representative catalogue data.
- [ ] Confirm privacy/cookie, terms, shipping, cancellation, return/refund, and contact policies and publish only approved content.
- [ ] Add sitemap/canonical metadata and verify SEO, 404/500/maintenance behavior, and browser back/forward handling.
- [ ] Run end-to-end, security, and load tests against the launch environment before claiming production readiness.

## Production readiness backlog (future TODOs)

The following items from the production-readiness audit remain deferred until business approvals, infrastructure choices, or end-to-end runtime verification:

- **API, scaling & monitoring:** Replace in-memory single-instance rate limiter (`lib/rate-limit.ts`) with Redis/distributed rate limiting; add centralized error tracking, backend exception monitoring, API latency monitoring, failed payment/upload alerts, and automated load testing.
- **Auth & account lifecycle:** Configure production email delivery for verification and password-reset flows; evaluate phone/OTP login if required; verify cross-tab session revocation and multi-tab logout in browser E2E.
- **Payments, checkout & fulfilment:** Verify COD order creation/cancellation/cash-collection transitions and Razorpay sandbox checkout, failures, timeouts, and webhook reconciliation end-to-end; add coupon/discount engines if approved, tax/GST rules, delivery region checks, estimated delivery dates, order confirmation emails, and carrier tracking.
- **Images & storage:** Replace local `public/uploads/` storage with managed object storage/CDN, image compression/optimization pipeline, and orphaned-upload cleanup job.
- **Admin & auditing:** Persist admin audit logs (currently structured server logs in `lib/audit-log.ts`) and inventory transaction history in PostgreSQL; add bulk CSV import with validation if required; add full admin order search/filtering and signed-in E2E browser verification.
- **Storefront & compliance:** Add privacy, terms, shipping, cancellation, and return/refund policy pages plus cookie consent if required; decide whether variants are needed; complete 320px/774px/desktop responsive and keyboard/screen-reader accessibility audit; add maintenance mode and integration/E2E checkout test suite.

## Update protocol

After each implementation task, mark only verified tasks complete, add newly discovered work to the correct phase, and update the status and latest handoff in `PROJECT-CONTEXT.md`. Record lasting rationale in `DECISIONS.md`.
