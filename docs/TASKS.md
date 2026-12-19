# Active tasks and roadmap

This is the working checklist. Keep it synchronized with the implementation and [PROJECT-CONTEXT.md](../PROJECT-CONTEXT.md). A task is complete only when the change exists and its stated validation has passed. Do not check off unimplemented plans.

## Current status

- [x] Keep published product pages resolvable when optional product-detail columns are missing or incompatible; retry slug/SKU lookup using core catalogue fields.
- [ ] Redeploy the product-page lookup fallback and verify the live `/product/urysts` route.
- [ ] Apply `20261220_multiple_product_categories`, `20261220_product_details_seo_gst`, and `20261220_order_trash` to MySQL.
- [x] Add a persisted English/Hindi full-site language switch in the desktop header, mobile menu, search UI, checkout footer, and main footer.
- [x] Add admin order Trash support with 30-day soft-delete retention, restore actions, and server-managed refund-pending/refunded status marking.
- [x] Prevent the admin order list from remaining in a refreshing state when its already-selected filter is clicked again.
- [x] Serve legacy singular `/api/upload/...` image URLs through the current protected upload handler, preserving public-reference checks for both URL forms.
- [ ] Redeploy and verify legacy image URLs against production catalogue records and persistent storage.
- [ ] Apply `20261220_multiple_product_categories` to MySQL and verify a product appears in every selected category.
- [ ] Apply `20261220_product_details_seo_gst` to MySQL and verify legacy rows, new product fields, and persisted post-order GST breakdowns.
- [x] Add short/long product descriptions, shipping/origin/HSN fields, GST rate selection, SEO title/snippet editing, and editable product permalinks separate from unique SKUs. GST-inclusive amounts are snapshotted after order creation and shown in admin and the post-order bill, not checkout; the 20261220 schema migration still needs application and database verification.
- [x] Allow one product to belong to multiple categories; admin create/edit use a searchable picker with removable selected-category pills, and public catalogue APIs/pages query every assigned category.
- [x] Keep the Orders page filters, including Trash, visible even when the active order list is empty; clarify the empty Trash state.
- [x] Keep homepage category cards scattered and slightly floating on mobile and desktop, with spacing to prevent overlap.
- [x] Rotate the admin-configured free-delivery threshold and Pan India delivery message in the announcement above the header.
- [x] Add an admin switch for the ₹70 COD advance, verify the capture before confirmation and show the remaining balance. Local payment and email tests cover the split and repeat callbacks.
- [ ] Apply `20261218_cod_advance` and verify Razorpay test-mode checkout, expiry, refunds and final COD collection against staging MySQL.

- **Current milestone:** Phase 5 — storefront, catalogue/admin, review moderation, and payment foundations are implemented; authenticated COD/admin flows, Razorpay sandbox verification, and accessibility checks remain.
- **Customer accounts:** Admin list, verification OTP resend, disable/restore with session revocation, guarded deletion, and self-service deletion are implemented. Accounts with orders are anonymized while order records remain; signed-in browser verification is still pending.
- **Public customer contact:** The user-approved WhatsApp URL flows through the shared validator to Contact, the footer, the floating button, and product/order support. The user has approved exposing its validated phone number as a `tel:` link and Organization telephone. Public support email has not been supplied, and the registered postal address is pending.
- **Agent discovery:** The homepage registers read-only WebMCP search/list/get catalogue tools when supported by the browser. Sitemap entries now carry last-modified timestamps, and `llms.txt` uses absolute canonical links. Local HTTP checks confirmed homepage/sitemap/`llms.txt` responses and an actual 404 for an unknown route; database-backed catalogue data could not be exercised because the configured MySQL server is unreachable.
- **Header and settings recovery:** A recurring, dismissible sign-in button below the profile icon and a fix for the Store settings input crash are implemented; live browser verification remains pending.
- **Homepage category hero:** Desktop and mobile cards use an irregular scattered layout with distinct positions, mild tilt, and restrained bounded drift. Card positions keep their full size and hover expansion above the section bottom edge. Overlap stays light enough to keep category titles readable, and all active categories appear across successive positions. Browser verification against live catalogue data remains pending.
- **Homepage product cards:** Featured and Counting Ring product cards use compact horizontal rails on mobile so about two cards and part of a third fit in view; desktop layouts remain unchanged.
- **Add-to-bag feedback:** Show the brief confirmation as a translucent overlay across the product image only.
- **Category product grid:** Category listings use two columns on mobile and four columns from desktop widths; the shared search/discovery grid keeps its own responsive layout.
- **Mobile reading progress:** The mobile policy contents control stays in document flow so it does not cover article text; the sitewide reading-progress line sits below the mobile header, including on the profile page.
- **Coupons:** Every coupon provides a percentage discount with an optional free-form gift name. Gifts are saved as zero-price order-item snapshots and do not use catalogue inventory. Migrations convert legacy gift-only coupons to the existing 5% default and migrate selected product names; migration application and browser checkout verification remain pending.
- **Order confirmation email:** Newly placed COD orders and newly paid Razorpay orders schedule a branded HTML/plain-text email after the order response. Local development writes email previews to ignored `.local-mail/` when SMTP is unavailable. Production SMTP configuration and live delivery verification remain pending; delivery failures are logged but do not have a durable retry queue.
- **Application implementation:** All active categories and products from the local sample catalogue are temporarily visible in public catalogue, search, wishlist, and checkout flows while sample data is being cleaned up. The configured database currently exposes 19 illustrative products across five categories; no records were deleted. Demo products are documented as sample data but do not show a `TEST` badge on product cards; the intended store focus remains japa malas. Once the user removes legacy sample data, reapply mala-only public and order scoping. Remaining implemented features are summarized in [PROJECT-CONTEXT.md](../PROJECT-CONTEXT.md).
- **Documentation baseline:** Includes project requirements, AI instructions, architecture, design direction, roadmap, reference repositories, and launch checks.
- **Blocking business decisions:** Verified product details/prices/imagery, official social URLs, approved posts/photos, exact shipping charges/free-shipping threshold, registered business postal address, and confirmed Hostinger plan/runtime limits. The user-approved India-wide 7–10 working day delivery estimate and damage/defect return terms are implemented. The supplied Tulsimalas wordmark is used consistently; the favicon awaits a user-provided asset. Configure and verify the selected Hostinger email and persistent image-storage settings.
- **Delivery-related pending:** Pincode serviceability/ETA is not enabled until shipping coverage and provider rules are approved; back-in-stock delivery is not enabled until a consent/retention policy is approved.
- **Admin 2FA and uploads:** Administrator email-code 2FA is now enforced across admin pages and APIs, once per authenticated session; the signed assertion is invalidated by a new login. SMTP delivery and signed-in browser verification remain pending. Uploads use the Hostinger-compatible persistent filesystem path; production storage configuration and verification remain pending.
- **Image file selectors:** Visible admin file inputs for category/product image replacement now have a consistent styled button, filename area, focus indication, and disabled state; creation and homepage upload pickers retain their existing custom surfaces.
- **Admin quick edit:** Product quick-edit fields display in two columns on wide screens, with the save action spanning both columns; mobile stays single-column.
- **Product edit validation:** Category edits omit unchanged unique SKU/slug values from updates and return a field-specific duplicate error when available.
- **Reels feature:** The additive Prisma model, shortcode-only input parser, protected admin manager/APIs, public feed, and homepage embed section are implemented. The cover-column migration was applied to MySQL and Prisma Client regenerated; browser/accessibility checks remain pending.
- **Build generation:** `pnpm build` explicitly regenerates Prisma Client from the checked-in schema before Next.js type checking, so cached deployment installs cannot leave Reel and category model types stale.
- **Hostinger MySQL table casing:** Prisma models map to the lowercase tables in the imported database. `prisma validate`, TypeScript, and tests pass; deployed query verification and fresh-database migration alignment remain pending.
- **Migration operations:** W6/W7 tools and W8 synthetic safety tests are integrated, but no real data or database operation was run. MySQL fixtures, backup/restore rehearsal, browser/concurrency QA, and source/target reconciliation require approved staging resources.
- **Mobile production layout:** The category hero uses its scattered mobile card arrangement and stacked copy; the Reels carousel uses flat horizontal transforms on mobile, and the full-screen menu has explicit styles outside feature-support queries to keep it usable in embedded browsers. Deployed-device verification remains pending.
- **Category directory:** The `/categories` grid uses two columns on mobile and four columns at large screen widths.
- **Homepage category hero copy:** The hero uses the user-provided Vrindavan Tulsi Mala headline and supporting copy.
- **Homepage category selection:** Category create/edit forms include a persisted “Show on homepage” option. Selected categories appear in the scattered hero and have a dedicated product carousel before All collections; they are omitted from both the All collections band and the later Counting Ring to avoid hiding or duplicating their products. Featured carousels include active out-of-stock products so the configured visibility preference does not blank a curated category; product cards retain their unavailable state. Navigation and the category directory still include all active categories.

## Phase 0 — Project understanding and docs

- [x] Record verified current stack and existing commands.
- [x] Define product scope, constraints, architecture proposal, and phased delivery.
- [x] Establish AI workflow and design/styling guidance.

## Phase 1 — Storefront foundation and UI

- [ ] Complete the Instagram Reels section: the carousel is placed in the final “Take a breath” homepage area with the interactive breath beads, displays vertical Instagram embeds without stored cover images, uses viewport-aware sizing, and drops visible cards into place in a staggered scroll entrance; finish browser, responsive, accessibility, and performance verification. Existing upload requirements and the 3D wheel have been removed.
- [x] Add a brief reduced-motion-aware shake to the guest sign-in reminder and make its dismiss control visible with reserved message space and a high-contrast close button.
- [ ] Browser-check the admin Reels add/edit and added-reels panels at desktop and mobile widths, including both the empty and populated library states.
- [x] Apply the Reel migration, including dropping `Reel.coverImage`, and regenerate Prisma Client.
- [x] Replace the scattered homepage hero product cards with active category cards linking directly to their category pages; keep product actions in the collection sections below.
- [x] Show every active category card in a scattered, slightly floating mobile layout and increase mobile category, item-count, heading, and support-copy type sizes.
- [x] Reduce desktop category hero card overlap by spacing up to five cards evenly across one row and using a second row for additional cards, preserving existing floating, hover, entrance, and scroll effects.
- [x] Keep category cards visually scattered with clear spacing and subtle float; retain hover/focus behavior and the bottom scroll-fading cue.
- [x] Keep the editorial line inside the category hero headline and fade it as the hero scrolls away; respect reduced motion.
- [x] Add a persisted “Show on homepage” option to category create/edit and use it to curate the scattered category hero without hiding categories elsewhere.
- [x] Suppress scrolling inside Instagram reel iframes where the embed honors the iframe scrolling setting; keep the full active reel list loaded by the public API and reachable through carousel navigation.
- [x] Place the homepage reels section after All Collections and before the product collections.
- [x] Restore the reels carousel's perspective 3D arc and continuous card movement, including with two active reels; render one eager Instagram embed for each active reel, including reels beyond the first seven.
- [x] Eagerly load displayed Instagram reel embeds before the section enters view and show reel embeds in side cards instead of generic “View reel” labels.

- [ ] Confirm product type/content and imagery rights.
- [x] Inspect starter page, layout, global styles, and project configuration before changing UI.
- [x] Define a responsive design system using Tailwind, Astryx neutral theme, and CSS custom properties.
- [x] Build shared site header, navigation, search entry point, footer, and concept-store announcement.
- [x] Restore the homepage category band as a stable image-first grid on desktop and tablet, with 1:1 category images and no scroll-trigger hidden cards.
- [x] Redesign the shared storefront header as “Quiet Header”: slim announcement, 72px three-zone main bar, category data navigation and mega-menu, unified counters, expanding desktop search, scroll-collapse behavior, full-screen mobile menu/search, and the temporary Figma capture script removed.
- [x] Render the full-screen mobile search panel in a document-level portal and constrain its input and suggestions to the viewport width so sticky-header containing blocks cannot offset the search UI; deployed device verification remains pending.
- [x] Simplify the mobile storefront menu to Search and an expandable list of active categories; keep wishlist/profile access in the header and omit admin navigation from the storefront menu.
- [x] Display literal `\\n` sequences as spaces across public/admin category labels, selectors, and accessibility text without changing stored category names; interpret those markers as intentional next lines only in homepage landing hero cards using the shared formatter.
- [x] Convert the All Collections grid into a swipeable, scroll-snapping horizontal carousel with previous/next controls, preserving card proportions and the existing scroll-triggered entrance.
- [x] Create labeled sample categories/products with local placeholder illustrations and no subcategories.
- [x] Build homepage category and featured-product sections using original styling/assets; the hero now uses category cards, with products kept in the collection sections.
- [x] Remove the unused homepage carousel controls from admin; retain legacy slide records without exposing editing UI or write API.
- [x] Implement homepage introduction and bead illustration content; the separate category hero occupies one viewport.
- [x] Remove the mala fracture image section from the rendered homepage at the user's request; keep the Counting Ring and existing collection/product discovery.
- [x] Stabilize Counting Ring SVG bead coordinates for hydration and configure Tailwind PostCSS compilation so Webpack production builds emit utility classes.
- [x] Retain five-second carousel autoplay with play/pause, previous/next controls, keyboard navigation, and reduced-motion handling in the carousel component.
- [x] Add a mobile-safe floating social dock outside admin routes; keep controls visibly unavailable until official profile URLs are supplied.
- [x] Remove the app-wide route skeleton; stream home product carousels separately without carousel placeholders, retaining product-specific skeletons and lazy-loaded product images.
- [x] Build category listing, search results, and empty states.
- [x] Add footer-linked privacy, shipping, returns/refunds, and terms pages with customer-facing policies.
- [x] Keep the mobile policy contents control in the article flow and position the global reading-progress line below the mobile header.
- [x] Add a responsive dark-green category bar below the header on non-home pages, with a Show all categories link and a responsive `/categories` directory.
- [x] Build product detail page with availability and quantity/add-to-cart affordances.
- [x] Revert the “Hold It Up” product-detail presentation at the user's request, restoring the pre-redesign page and preserving existing commerce behavior.
- [x] Support safe basic Markdown in product descriptions, with an admin Write/Preview toggle and smaller description typography on detail and quick-view pages.
- [x] Refresh product details with a structured price/purchase layout, shared shipping and returns/replacement policy accordions, and an honest empty reviews state.
- [x] Put wishlist/share actions on the product image, add thumbnail gallery zoom with pointer magnification, compact Add to bag/Buy now actions, and use `/product/{sku}` with legacy slug redirects.
- [x] Place product thumbnails beside the main image on desktop and switch the image on thumbnail hover; retain click/touch support.
- [x] Remove the main image index/count and place previous/next controls at the image's bottom-right.
- [x] Center the product zoom and quick-view dialogs on a light neutral surface, remove the visible zoom hint, and show low-stock quantities (1–5 remaining) on product cards and product details.
- [x] Use a near-opaque blurred sticky header and a shorter, evenly spaced category strip with a bottom border.
- [x] Add debounced image-led search suggestions with a link to the dedicated results page, responsive wrapping price/availability filters and sorting, product quick view, and mini-cart drawer.
- [x] Expand search into site-wide discovery: typo-tolerant product matching, rupee price intent such as “mala under 500”, and grouped collection/page/policy matches in suggestions and results; keep matching price rules through paginated product loading.
- [x] Improve search field surfaces, selected suggestion background/border, and sort-select hover/focus states.
- [x] Remove the TEST pill from product cards while keeping demo data clearly identified in project documentation and test-review labels.
- [x] Add mobile-first price/in-stock filter chips, active-filter count, clear action, URL synchronization, and browser back/forward restoration.
- [x] Add reduced-motion-aware desktop second-image crossfade on product cards while retaining manual gallery controls.
- [x] Smooth pointer tilt and reveal/reset motion on product cards with an eased 60fps tilt state and restrained 8px enter movement.
- [x] Show sample-policy free-delivery progress in the bag and mini-cart; current catalogue prices are re-read for the drawer estimate.
- [x] Support guest-local wishlists and idempotent, server-validated merge into the signed-in customer wishlist.
- [x] Add product-card galleries/borders, scroll reveal animations, mobile sticky add-to-bag, recently viewed products, and related recommendations.
- [x] Add subtle perspective and depth to scroll reveals, with a lightly tilted, shadowed 3D bead illustration and a reduced-motion-aware hover response.
- [x] Keep wheel scrolling responsive across Next.js route transitions by applying the Next.js 16 smooth-scroll override and resetting Lenis after navigation.
- [x] Replace the product-card hero with a deterministic scattered category wall using active category data and direct category links; retain hover/focus zoom, add a “View category” action for pointer and touch users, and keep product commerce actions in the collection sections below.
- [x] Replace the homepage's hard-coded category-name marquee with links generated from the active category data.
- [x] Populate the top announcement strip with a moving active-category marquee and show COD availability only when the persisted store setting is enabled.
- [x] Add an admin Copy action that prefills a new product form with the source listing and images, generates an available parenthesized SKU suffix, and starts the copy as a draft; validate reused images against the source product, show field-specific errors above invalid fields, and retain the one-image minimum.
- [x] Redesign the cart with staggered item rows, stock-aware quantity controls, animated exact-value totals, removable rows with a five-second undo, a receipt-style sticky summary, a mobile summary sheet, drawer-to-row thumbnail continuity with a fade fallback, and featured-product suggestions only when available; preserve the existing cart store and server-authoritative checkout.
- [x] Remove exact inventory counts from customer-facing copy; use “Limited availability” and calm quantity-limit messages while keeping cart and server-side availability checks intact.
- [ ] Browser-verify cart removal/undo, stock limits, drawer thumbnail handoff, mobile sheet drag dismissal, keyboard focus, and reduced-motion behavior.
- [ ] Add collection register previews as a separate editorial homepage enhancement; this is outside the product-wall replacement.
- [x] Add product image swipe/zoom transitions, complementary collection suggestions, animated cart drawer/add confirmation, skeletons, and reduced-motion-aware empty/error/CTA feedback.
- [x] Show all active products in category-specific homepage carousels and use a compact horizontally scrollable category strip.
- [ ] Replace the five stacked homepage collection rows with an accessible scroll-driven Counting Ring on large desktop and an unpinned collection rail with stacked product tracks on mobile and tablet; preserve the existing catalogue and commerce interactions. Four-product fans use one horizontal row; six-item fans use larger, repositioned cards. The six-item layout and Add to bag hit targets were checked at 1200×720; broader keyboard, reduced-motion, tablet, and overflow verification remains pending.
- [x] Keep the Counting Ring title, selected collection content, and progress readout synchronized when scroll tracking changes the active stop, including static and reduced-motion layouts.
- [x] Make every coupon apply a percentage discount and support an optional free gift alongside it. Validate and reserve the gift independently so unavailable gifts do not cancel the discount.
- [ ] Complete the mobile-first homepage redesign for 320–767px: 56px compact header, full-screen collection menu, horizontal snap collection tracks, 78vw cards (260–340px), 7-item end cards, bottom Bag pill, a category-card hero with direct category links, and sticky collection chapters with rotating ring numerals. Mobile product cards stay stationary during scroll. Desktop pinned effects remain gated to larger viewports. Production build and narrow-width browser checks pass; the category hero composition is refined, with no document overflow observed at 320, 390, 480, or 1100 CSS px and its scroll handoff observed at 390px. Animated collection interactions, sheet history, full 320–932px/landscape matrix, Lighthouse, and real-device Safari/Android checks remain.
- [x] Prevent the mobile Counting Ring heading from overlapping its product rail by resetting the inherited sticky offset when the heading returns to normal flow; browser-checked a 16px gap at 377 CSS px with scroll animation active.
- [x] Apply a restrained, staggered collection-entry reveal to homepage product cards on mobile, matching the All Collections entrance while respecting reduced motion.
- [ ] Reapply japa-mala-only catalogue, wishlist, checkout, and order scoping after the user removes legacy sample categories/products.
- [x] Keep Google ratings hidden; add verified-order onsite reviews with administrator moderation and TEST labels for test records.
- [x] Add a “Write a review” link to each delivered, paid item in order history, anchored to its product review form and consistent with server-side review eligibility.
- [ ] Browser-check the delivered-order review link on desktop and mobile, including its product review anchor.
- [x] Replace review-rating dropdown with a keyboard-accessible star selector that visibly fills selected stars, previews gold stars on hover, and commits the chosen rating.
- [x] Use a static homepage review-carousel preview with explicit demo labels; do not show customer reviews or ratings on the homepage.
- [x] Show the approved, non-test average rating as a numeric score with a star icon and review count beneath each product title, linked to the product review section.
- [x] Identify the reviewed product in admin moderation and remove the control for marking reviews as test data; retain labels for existing test records.
- [x] Add the social footer and floating WhatsApp contact action; the user-approved WhatsApp URL is configured centrally, while original social posts and photos remain deferred.
- [x] Bound catalogue-list image reads to four images per product.
- [x] Improve product-card quick view and show in-cart quantity controls beside Add to bag.
- [x] Remove the redundant category chip from product cards while retaining category labels on product pages and navigation.
- [x] Add wishlist sprinkle and cart/quantity micro-interactions.
- [x] Position the shopping-bag item count at the top-right of its icon.
- [x] Polish the admin orders page with order metrics, status filters, search, compact status indicators, expandable customer/item/total details, and explicit confirmation before cancelling unpaid orders.
- [x] Add responsive profile, sign-in, and sign-up screens; connect email/password forms to self-hosted Better Auth.
- [x] Use mobile-first base layouts and larger-screen breakpoints for the pages implemented.
- [x] Browser-check the compact layout at 619 CSS px across home, category, product, search, and cart routes; verify navigation and no horizontal overflow.
- [x] Browser-check the hero carousel at 484px and 819px CSS widths: one slide fills the scroller, next advances one full slide, and profile/auth routes render without horizontal overflow.
- [x] Browser-check 17 public routes at 320px, 374-376px, and 768px CSS widths; verify category strip visibility, responsive category limits, and no document-level horizontal scrolling.
- [ ] Verify layouts at 320px, exactly 774px, and desktop widths; complete keyboard/accessibility checks.
- [ ] Investigate the existing React hydration error (#418) on client-side product navigation when the cart has items; standard product-card links also reproduce it, while direct product URLs render.
- [x] Run `pnpm build` and `pnpm exec tsc --noEmit`.
- [x] Resolve existing `pnpm lint` errors in `components/admin/admin-order-manager.tsx`, `components/admin/product-edit-form.tsx`, `components/store/checkout-view.tsx`, and unused import warning in `app/api/admin/categories/route.ts`; full `pnpm lint` passes with zero errors/warnings.

## Phase 2 — Shopping flow

- [x] Choose browser-local cart persistence for the frontend-only prototype.
- [x] Implement add/update/remove cart items and refresh persistence.
- [x] Keep cart product resolution independent of quantity changes so quantity controls update optimistically without re-fetching product details.
- [x] Add mini-cart drawer with add, remove, and full-bag review actions.
- [x] Implement validated checkout form and server-priced order review.
- [x] Build the Calm Checkout presentation: checkout-only secure shell, Bag/Details/Delivery/Payment/Review progress, persistent staged contact/address fields, server-quoted thermal summary, mobile summary accordion and sticky action, review edit links, and order confirmation receipt; preserve existing auth, stock, shipping, COD/Razorpay, idempotency, and order handlers.
- [x] Complete source validation for the current checkout tree: targeted ESLint, `pnpm exec tsc --noEmit`, `pnpm test` (16/16), `pnpm build`, and `git diff --check` pass.
- [ ] Browser-verify signed-in checkout stage navigation, Back/Forward, field validation/focus, mobile keyboard/action layout, payment failures/retry, and reduced motion. The signed-out browser redirect to `/sign-in?next=/checkout` is verified; provider checkout remains sandbox-gated.
- [x] Implement COD/manual order confirmation without misrepresenting payment as collected.
- [x] Send a branded order email after a newly confirmed COD order or a newly paid Razorpay order (including webhook-first payment), without blocking the checkout response; verify template escaping and payment-status wording. SMTP-backed production delivery remains pending.
- [x] Show an order-confirmation loading screen for at least 1.5 seconds followed by a restrained success receipt after COD placement or verified online payment; include a copyable reference, Continue shopping and order-status actions, and redirect to order details after three minutes.
- [x] Add focused unit tests (`pnpm test` via `node --test`) for product/category/order validation, shipping calculations, versioned browser storage, and timeout/retry fetch helpers.
- [ ] Verify out-of-stock, quantity limits, empty cart, and invalid form cases.

## Phase 3 — Data and backend

- [x] Approve and implement the local backend foundation: Next.js Route Handlers, MySQL + Prisma, self-hosted Better Auth, and Zod.
- [x] Configure Prisma for MySQL and use server-authorized local or persistent image storage.
- [ ] Apply the checked-in Prisma migrations to the configured MySQL database and verify `/api/health` from the user's local environment.
- [ ] Exercise authenticated admin uploads and image delivery against the configured persistent storage.
- [x] Define auth, category, product, and product-image persistence schema and generate the initial migration.
- [x] Configure a local MySQL database and apply the initial migration.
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
- [x] Use the delivery-confirmation timestamp to enforce the fixed 72-hour damage/defect return window.
- [x] Add up to three saved customer delivery addresses with owner-scoped APIs and selectable address cards in checkout.
- [x] Add product-review persistence, server-side completed-order eligibility, moderation APIs, and validation tests.
- [ ] Add tests for order creation, price calculation, and inventory edge cases.

## Phase 4 — Authentication and admin

- [x] Confirm account policy: guests may browse; an account is required to purchase.
- [x] Select self-hosted Better Auth email/password authentication using MySQL-backed Prisma models.
- [x] Add managed six-digit OTP verification; never log OTP values.
- [x] Enter verification codes in six sequential digit fields with auto-advance, paste, and keyboard navigation.
- [x] Let customers create/sign in to unverified accounts, use a dedicated `/verify-email` page immediately or later from their profile/checkout, and enforce verified email at checkout and customer order APIs.
- [x] Add a protected, searchable customer list with verification-code resend, account disable/restore, and hard-delete confirmation.
- [x] Let an existing administrator promote an active, email-verified customer after server-side current-password verification; audit successful role changes.
- [x] Add customer self-service account deletion; revoke sessions and remove profile/auth data, anonymizing personal order/service-request details when order history exists.
- [ ] Browser-verify admin customer actions, disabled sign-in rejection, verification delivery/local capture, and both account-deletion branches with test accounts.
- [ ] Configure Hostinger SMTP with an approved sender mailbox and production secrets; verify OTP, password-reset, and order-confirmation delivery before production account use.
- [ ] Select a notification policy before promising back-in-stock notifications.
- [x] Add persistent user/profile data and server-side sign-in/sign-out flows; public signup cannot set roles.
- [x] Enforce admin authorization server-side on the protected admin page and all admin APIs.
- [x] Select restricted operator-run promotion of an already verified account as the initial admin bootstrap; later invitations remain future work.
- [x] Validate the admin promotion command against the local MySQL database.
- [x] Add category/product creation, product price/stock fields, draft/publish controls, and local image upload with cumulative multi-batch selection.
- [x] Add responsive admin sidebar/header entry, category image management with square presentation, and a dedicated multi-image product creation page.
- [x] Require unique product SKUs, show price/MRP as rupees, require at least one product image, and display product/category images in square 1:1 frames filled without inset padding.
- [x] Show selected product images in a horizontal, drag-reorderable thumbnail row with corner removal and accessible reorder controls.
- [x] Use `/product/{sku}` product URLs; redirect legacy root-level and `/products/{slug}` product URLs.
- [x] Replace the header category dropdown and Shop all link with a compact non-home category bar and an all-categories directory.
- [x] Resolve cart product details from the current public catalogue rather than hardcoded products.
- [x] Smoke-check public home/catalogue responses and confirm an unauthenticated category mutation is rejected.
- [x] Add product search, category/status filters, top-of-list quantity-per-page control (8/16/24/48) with numbered navigation and result ranges, quick edits for price, stock, category, and tags, dedicated product editing, and lifecycle actions.
- [x] Apply shared numbered pagination, range summaries, and 10/25/50/100 page sizes to admin product, category, customer, order, review, request, and notification lists; render customer accounts in a responsive table.
- [x] Add admin order/review pending-count badges, an admin-only notification dropdown, and a notifications inbox backed by current pending records.
- [x] Add a protected Store settings page with COD controls backed by a generic persisted key/value setting model; record setting changes in the admin audit log. The fixed 72-hour damage/defect return policy is not admin-configurable.
- [x] Remove the protected Homepage content editor; homepage feature sections remain static.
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
- [x] Add protected review-request and all-reviews admin tabs, audited permanent deletion, and public approved-review display.
- [x] Add server-validated COD payment/fulfilment transitions and administrator confirmation of collected cash; carrier tracking remains unavailable until fulfillment integration exists.
- [ ] Verify invalid product/category state-transition cases.

## Phase 5 — Payments and shipping (approval required)

- [x] Add optional, admin-controlled COD; keep it disabled by default and require administrator confirmation before marking COD funds as received.
- [ ] Confirm online payment methods/provider for production.
- [ ] Confirm shipping coverage, fulfillment process, and provider.
- [ ] Choose approved shipping rules/provider before enabling pincode serviceability or estimated delivery dates.
- [x] Set up a secure Razorpay credential path outside source control; support test and live key IDs through validated server configuration.
- [x] Implement Razorpay checkout, server-side payment verification, and webhook handlers with guarded order/payment states; checkout loading, unavailable, failure, cancellation, and retry states are surfaced.
- [x] Surface sanitized Razorpay provider error codes and safe setup/retry guidance when checkout preparation fails; never return credentials or raw provider payloads.
- [x] Implement idempotent webhook handling; sandbox replay and transition tests remain pending.
- [ ] Test success, failure, cancellation, duplicate webhook, and refund/manual handling.
- [ ] Obtain explicit approval before enabling live services or incurring costs.

## Phase 6 — Launch readiness

- [x] Establish shared app-wide stacking layers and fix mobile fullscreen search/menu, floating-control, and drawer/toast collisions; verify responsive overlay hit-testing.
- [ ] Complete the relevant checklist in [LAUNCH-CHECKLIST.md](./LAUNCH-CHECKLIST.md).
- [ ] Test realistic peak concurrency, not only daily visitor totals.
- [ ] Verify production environment variables, database backups, monitoring, and recovery.
- [x] Add operator-run MySQL backup and guarded restore commands, plus Next.js server error and database-health webhook alerts; scheduling, hosted snapshots, alert ownership, and recovery drills remain pending.
- [x] Add admin operations status for app/database/auth, alert configuration, and local backup presence; add persisted shipping rates, free-shipping threshold, low-stock threshold, and out-of-stock catalogue visibility.
- [x] Defer global Lenis/GSAP/ScrollTrigger imports until after client hydration and skip loading them when reduced motion is requested; production Core Web Vitals verification remains pending.
- [x] Patch the reported transitive `js-yaml`, `deepmerge-ts`, and `effect` advisories with pnpm workspace overrides; targeted advisory rescan is clean. Recurring dependency scanning remains pending.
- [ ] Complete legal review of privacy, terms, shipping, cancellation, and return/refund policies; add the registered business postal address to contact/policy details.
- [ ] Confirm domain, deployment target, and production rollout/rollback procedure.
- [ ] Only claim production readiness after critical journeys and operational checks pass.

## Production-readiness backlog (from the supplied checklist)

Do not enable paid/live services or publish policy claims without explicit approval and confirmed business details. Items marked complete above are implemented foundations, not proof of launch readiness.

### P0 — Money, identity, and inventory

- [ ] Run sandbox end-to-end tests for checkout, payment success/failure/timeout, duplicate submissions, webhook replay, and simultaneous purchase of the last item.
- [ ] Add automated tests for server pricing, shipping thresholds, stock reservation/release, idempotency, and payment/order-state transitions.
- [ ] Configure and verify production Hostinger email verification and password recovery; verify session expiry, logout-all-devices, and multi-tab auth synchronization.
- [ ] Verify the enforced admin email-OTP flow through SMTP: admin APIs must deny access before OTP, admin-page navigation must not repeat OTP, and logout/new login must require a fresh code.
- [ ] Replace process-local rate limits with a distributed/deployment-aware limiter for auth, order, payment, search, and upload endpoints.
- [ ] Verify CSP, HTTPS, production CORS, CSRF/origin controls, server-side authorization, and customer-data access before deployment.

### P1 — Input, networking, state, and uploads

- [ ] Add API contract tests for empty, whitespace-only, malformed, boundary, and unauthorized inputs; confirm errors are consistent and non-sensitive.
- [ ] Test offline/network timeout and retry behavior for checkout and uploads; ensure retries cannot duplicate orders or payments.
- [ ] Test local storage unavailable/quota/corrupt-data behavior, cart expiry/stale products, cross-tab updates, and user-state cleanup on logout.
- [ ] Verify stale search request cancellation, filter combinations, URL restoration, empty/error/retry states, and no duplicate infinite-scroll products.
- [ ] Add upload progress/retry, image compression, orphaned-upload cleanup, and broken-image fallbacks.
- [ ] Validate file byte signatures and server-side size/count limits for every upload path.

### P2 — Admin and customer experience

- [x] Redesign the account profile as “The Altar Desk” with hash-linked section navigation, order thread, wishlist pinboard, and animated address forms while preserving existing account and review flows. Verified by focused ESLint, TypeScript, and a production webpack build.
- [x] Add a brief, dismissible signed-out login reminder beside the profile icon, shown once per browser tab after authentication resolves. TypeScript, lint, and production build pass; live browser verification remains pending below.
- [x] Remove the hardcoded support number from public content and metadata, make WhatsApp links opt-in via a validated public URL, and add copyright text to both storefront and checkout footers. Regression tests and production build pass.
- [x] Fix Store settings inputs by capturing event values before deferred state updates. TypeScript and production build pass; live typing verification remains pending below.
- [x] Restore the homepage OpenStreetMap preview using its historical sample coordinates and correct the external map link format. Focused ESLint, TypeScript, and tests pass; production build completes, though static page generation logs the unavailable configured MySQL connection.
- [ ] Expand the admin overview with configured stock thresholds, out-of-stock listings, order/review/request queues, and recent product/order details. Focused ESLint and TypeScript pass; production build and signed-in browser verification remain pending because another Next.js build currently holds the build lock.
- [ ] Browser-verify the once-per-tab signed-out login reminder and Store settings fields after typing.
- [ ] Browser-verify the homepage map at mobile and desktop widths; replace its sample marker with the verified business location before presenting it as directions.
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
- [x] Add the user-approved WhatsApp URL as a validated default, retain `NEXT_PUBLIC_STORE_WHATSAPP_URL` override support, and wire it to Contact and other support links.
- [ ] Browser-verify the Contact page and WhatsApp links across the footer, floating button, product, and order support surfaces.
- [ ] Configure recurring off-host encrypted backups, managed database snapshots/PITR, centralized event storage and latency monitoring, client-side and handled payment/upload alerts, dependency scanning, and load tests at expected peak concurrency.
- [ ] Verify indexing/query performance, caching, response compression, font/image performance, and Core Web Vitals with representative catalogue data.
- [ ] Confirm privacy/cookie, terms, shipping, cancellation, return/refund, and contact policies and publish only approved content.
- [x] Add sitemap/canonical metadata and ensure only intended public routes are indexable.
- [x] Add agent-facing discovery: plain-text `llms.txt` with absolute canonical links, markdown homepage responses for `Accept: text/markdown`, public Store/Product structured data, WebMCP search/category/product tools, and a read-only MCP catalogue endpoint/server card. Sitemap entries include last-modified timestamps; local HTTP checks confirmed expected 200 responses and a real 404 for unknown routes.
- [x] Add the user-approved WhatsApp phone number as a `tel:` link and Organization telephone, derived from the validated public WhatsApp URL.
- [ ] Add the official registered postal address to Organization structured data after the user supplies it.
- [ ] Verify 500/maintenance behavior and browser back/forward handling.
- [ ] Run end-to-end, security, and load tests against the launch environment before claiming production readiness.

## Production readiness backlog (future TODOs)

The following items from the production-readiness audit remain deferred until business approvals, infrastructure choices, or end-to-end runtime verification:

- **API, scaling & monitoring:** Replace in-memory single-instance rate limiter (`lib/rate-limit.ts`) with Redis/distributed rate limiting; add centralized error tracking, backend exception monitoring, API latency monitoring, failed payment/upload alerts, and automated load testing.
- **Auth & account lifecycle:** Configure Hostinger SMTP for production verification and password-reset flows; evaluate phone/OTP login if required; verify cross-tab session revocation and multi-tab logout in browser E2E.
- **Payments, checkout & fulfilment:** Verify COD order creation/cancellation/cash-collection transitions and Razorpay sandbox checkout, failures, timeouts, and webhook reconciliation end-to-end; confirm email delivery-failure handling/retry needs; apply and browser-verify the coupon migration; determine tax/GST rules, delivery region checks, dynamic delivery estimates, and carrier tracking.
- **Images & storage:** Add upload progress/retry, image compression/optimization, orphaned-upload cleanup, and a CDN if traffic justifies it.
- **Admin & auditing:** Persist admin audit logs (currently structured server logs in `lib/audit-log.ts`) and inventory transaction history in MySQL; add bulk CSV import with validation if required; add full admin order search/filtering and signed-in E2E browser verification.
- **Storefront & compliance:** Add privacy, terms, shipping, cancellation, and return/refund policy pages plus cookie consent if required; decide whether variants are needed; complete 320px/774px/desktop responsive and keyboard/screen-reader accessibility audit; add maintenance mode and integration/E2E checkout test suite.

## Update protocol

After each implementation task, mark only verified tasks complete, add newly discovered work to the correct phase, and update the status and latest handoff in `PROJECT-CONTEXT.md`. Record lasting rationale in `DECISIONS.md`.

- [x] Apply the wishlist pinboard's graph-paper backdrop, white photo-sheet framing, and subtle card tilt to product-page same-collection suggestions while preserving carousel card sizing; targeted ESLint and diff check pass, production build compiled but stopped in TypeScript with environment spawn EPERM.

- [x] Restyle the all-categories directory with the wishlist pinboard paper surface, larger square-image category cards, subtle scattered tilt, and reduced-motion handling; targeted ESLint and diff check pass.

- [x] Extend the wishlist pinboard paper background and photo-sheet framing to category product listing pages while preserving existing product-card sizing and filters; targeted ESLint and diff check pass.
