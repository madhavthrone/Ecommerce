# Architecture and project structure

Instagram Reels use a separate Prisma `Reel` model with a unique shortcode and no change to product/category schema. `lib/instagram-input.ts` extracts only Instagram post codes from supported permalink/blockquote/iframe input and rebuilds a canonical URL, so raw embed markup is never persisted. `/api/admin/reels` uses the existing server-side admin and same-origin guards for create/update/delete/toggle/reorder; `/api/reels` exposes active records with shared caching. The homepage adds the section only when active records exist. The carousel eagerly mounts embeds for its displayed reel cards before the section enters view, up to seven cards, and supports responsive viewport sizing. Reel cover storage has been removed from the Prisma model and application API. Browser/accessibility verification remains tracked in `docs/TASKS.md`.

Database recovery and error-alert implementation details, operator commands, and outstanding production requirements are documented in [OPERATIONS.md](./OPERATIONS.md).

PostgreSQL-to-MySQL transfer tooling is isolated under `scripts/migrate-postgres-to-mysql/`; MySQL backup and restore are separate operator scripts. Import requires an exact target name and is production-disabled. These tools are not part of application request handling and have only been tested with synthetic fixtures; staging transfer and restore evidence remain outstanding.

Admin store settings are persisted in `StoreSetting`: COD availability, delivery charge, free-delivery threshold, low-stock label threshold, and out-of-stock catalogue visibility. Order quote and creation handlers read shipping values server-side; catalog loaders omit out-of-stock products when configured and attach the current low-stock threshold for storefront labels. The 72-hour damage/defect return window is fixed by the approved store policy and is not admin-configurable. The admin operations panel reads an authenticated status endpoint; local backup discovery does not imply managed or off-host backup coverage.

Coupons are persisted in the `coupon` table with a unique normalized code, a required percentage discount, an optional active catalogue product as a free gift, a minimum merchandise subtotal, and active state. Protected admin endpoints manage coupon records. Checkout keeps unlocked offers in the order summary and all offers in a dialog; shoppers must apply an eligible offer themselves. Quote and order creation recalculate discount eligibility from current server prices. An available optional gift is stored as a zero-priced order-item snapshot and reserves one unit through the normal order lifecycle. Apply `prisma/migrations/20261215_coupon_system/migration.sql`, `prisma/migrations/20261215_free_gift_coupons/migration.sql`, and `prisma/migrations/20261217_percentage_coupons_optional_gifts/migration.sql` in order before enabling the updated feature on an existing database. The latest migration assigns the existing 5% form default to legacy gift-only coupons before removing the exclusive benefit type.

Coupon management is available at `/admin/coupons` through `GET/POST /api/admin/coupons` and `PATCH /api/admin/coupons/[id]`. The authenticated checkout quote accepts an optional coupon code and returns offer eligibility; order creation independently validates the same code before persisting the percentage discount and any available gift item snapshot.

## 1. Current baseline

The storefront language switch uses a shared client provider and persists English/Hindi selection. A full-page interface translation layer updates known UI text, placeholders, and accessible labels without changing product/category names or price values. Admin order soft deletion uses `isDeleted`/`deletedAt`; `/api/admin/orders?trash=true` lists Trash entries and the admin order API permanently deletes records older than 30 days. Refund state remains in the order `paymentStatus` field and is changed only by authenticated admin actions.

Products use a primary `categoryId` for backward compatibility plus a `ProductCategory` many-to-many join table. Admin product create/edit submissions validate and persist all selected active categories, and public catalogue/category queries use the join table. The migration at `prisma/migrations/20261220_multiple_product_categories/migration.sql` copies every existing primary category into the join table.

Public agent discovery uses the static `public/llms.txt` with absolute canonical links, a Next.js Proxy rewrite for homepage requests accepting `text/markdown`, and Store/Product/Offer JSON-LD on the homepage and product pages. When supported by the browser, WebMCP registers read-only product search, category listing, and product lookup; calls are forwarded to the existing public catalogue tools. The MCP Streamable HTTP endpoint at `/api/mcp` exposes those same tools, and `/.well-known/mcp/server-card.json` advertises the endpoint. These public interfaces expose catalogue data only and cannot access accounts or perform shopping operations. Sitemap entries include last-modified timestamps, using catalogue record timestamps where available. Organization schema and the footer expose the user-approved telephone derived from the validated WhatsApp URL; the registered business address and public support email remain deferred until supplied.

The workspace has a storefront and a small protected admin area in the existing Next.js App Router project. The package manifest includes Next.js, React, TypeScript, Tailwind CSS, Astryx core/neutral theme, StyleX, Prisma, Better Auth, Zod, Three.js, and React Three Fiber. Prisma uses MySQL via `DATABASE_URL`; public catalogue pages use database records when configured and local sample data otherwise. The cart persists product IDs and slugs in browser localStorage, then resolves current product details from the public product API. User/auth, catalogue, order, wishlist, address, product-review, order-service-request, and store-setting models are implemented. Self-hosted Better Auth uses Prisma for credentials and sessions. Product images use local development uploads or the Hostinger-compatible persistent filesystem path. Verification, password-reset, and branded order-confirmation emails use Hostinger SMTP, with local order-email previews when SMTP is not configured in development. COD and Razorpay checkout/verification/webhook code exist; production payment and shipping integrations are not enabled or verified.

Admin mutation origin checks accept the actual request origin or the configured canonical `NEXT_PUBLIC_SITE_URL`/`BETTER_AUTH_URL` origin, so reverse-proxy internal hostnames do not cause false 403 responses while foreign origins remain blocked. Production image uploads require a persistent `HOSTINGER_UPLOAD_DIR`. Better Auth proxy IP-chain parsing can be configured with `BETTER_AUTH_TRUSTED_PROXIES` only after obtaining the hosting provider's exact proxy addresses.

Do not assume the future directory tree below already exists. Extend the existing project incrementally and preserve its established configuration.

## 2. Proposed initial architecture

Use one Next.js application for the public storefront, admin UI, and server-side operations. Render public catalogue pages on the server for SEO and efficient initial loads. Add client components only for interactive behavior such as search controls, quantity selection, image upload, and cart interaction.

Keep authoritative business rules, pricing, inventory checks, order/payment state transitions, authorization, and provider secrets on the server. Browser JavaScript is inspectable, so client components should contain only the UI interactions and state needed for the experience; they must never be treated as a security or business-rule boundary.

The backend uses the existing Next.js app with Route Handlers, Prisma on MySQL, self-hosted Better Auth, and Zod validation. Better Auth stores credentials and sessions through Prisma. New public accounts always receive the customer role. The schema includes user, auth, customer address, category, product, product-image, order/order-item, wishlist-item, product-review, order-service-request, and generic store-setting models. Prisma models map to the lowercase table names in the imported Hostinger database; the checked-in baseline's PascalCase table creation needs W0 alignment for fresh installs. Saved customer addresses are limited to three and use owner-scoped APIs. The guest wishlist is browser-local and is merged idempotently into the account wishlist after sign-in. All active sample categories/products are temporarily public and eligible for wishlist/checkout; restore japa-mala-only scoping after sample data is removed. Email verification uses the configured delivery helper; accounts can be created and signed into before verification, and the customer can request a code immediately or later from the profile. Checkout pages and customer order APIs require a verified account. Production email branding/provider and password recovery still need configuration.

Store settings use a protected admin Route Handler and a generic JSON key/value table. Cash on delivery is disabled by default and must be enabled in `/admin/settings`; the order API rechecks this setting server-side. The separate `codAdvanceEnabled` setting defaults to true. The server snapshots `codAdvancePaise` on each order. With the switch on, COD requires a bill above ₹70 and a verified ₹70 Razorpay capture before confirmation. With it off, COD confirms immediately. The full bill stays in `totalPaise`. Confirmed COD orders remain `cod_due` until the administrator records collection of the balance after delivery. Pending Razorpay orders can be retried from the customer order-detail page while their inventory reservation is active; expiry cancels the unpaid order and releases reserved stock, and these orders are excluded from fulfilment operations. Expiry is applied when relevant order, payment, or checkout requests run; no scheduled cleanup job is configured. Customers can submit cancellation requests before fulfilment. Return requests are limited to damaged/defective items, must be submitted within 72 hours after delivery, and require unboxing video evidence sent through WhatsApp; approved claims receive store-paid return shipping and a refund or replacement after manual review. Refund processing is manual and takes 7–15 working days after initiation. The admin's “Mark delivered” action records `fulfilledAt` as the delivery time used for the return cutoff.

For admin access, the initial bootstrap is a restricted operator-run command that promotes an already verified account. Existing administrators can promote active, email-verified customers from customer management after the server re-verifies the administrator's current password through Better Auth; successful role changes are audit logged. Later admin additions should use expiring, single-use invitations issued by an authorized admin. Public registration must always create customer accounts and must never accept client-supplied roles.

The current UI uses `components/store/` for the storefront shell, reusable UI and cart state, `lib/store-data.ts` for temporary catalogue content, and route segments inside `app/`. The shared `BrandLogo` component renders the user-provided `public/brand/tulsimalas-logo.svg` wordmark in storefront, admin, cart, checkout, footer, and preloader UI; favicon work is deferred until the user provides that asset. Astryx provides the current theme and accessible UI primitives; Tailwind and local CSS provide the storefront-specific layout and visual identity. Local SVG illustrations are temporary placeholders, not approved product photography. The global header does not show category links; category discovery remains on the homepage, in category/search routes, and the footer. A WhatsApp-only floating dock is rendered outside `/admin` on desktop and mobile using the provided contact link. Instagram links to `https://www.instagram.com/vrajwasi.in/` from the footer and a dedicated homepage section; Facebook and YouTube controls are omitted.

The cart route server-renders an optional page shell while `CartView` resolves current item data through the existing product API. `CartItemRow` preserves the shared cart-provider operations and stock checks; quantity/subtotal values update immediately while CSS animates their visual text. `ReceiptSummary` displays only the existing subtotal and sample free-delivery progress, leaving delivery and order totals to the server checkout quote. The mobile receipt sheet supports tap and drag dismissal, and the drawer-to-cart thumbnail handoff uses a transform-only overlay with the staggered row fade as fallback. Undo toast and sheet state are presentation-only. Empty-cart featured suggestions are fetched from the existing products API only after the empty state mounts, so recommendation availability does not delay the cart page.

Checkout remains an authenticated, verified-email-only route. Its presentation uses a checkout-specific shell and four in-page stages (Details, Delivery, Payment, Review) after the Bag route. The existing mounted form retains contact/address values between stages and uses browser history for step navigation. `OrderSummary` renders only the current server quote's items, subtotal, shipping, and total; no extra shipping options, tax, discounts, or coupon values are synthesized. Order placement continues through the existing idempotent API and Razorpay/COD handlers, and the confirmation receipt replaces quote totals with values returned by order creation before the cart is cleared. Newly confirmed COD orders and newly paid Razorpay orders schedule a branded text/HTML confirmation after the response, including when a webhook records payment first; production SMTP delivery and durable retry behavior remain unverified. The order-detail route reuses the profile's existing Placed/Processing/Fulfilled bead timeline and status mapping, and displays an optional administrator-entered HTTPS tracking URL without fetching carrier status.

Coupons always apply a percentage discount when their minimum spend is met and may include an optional free-form `freeGiftName`. The gift name is not linked to catalogue products or inventory. An eligible quote adds it as a zero-price line, and order creation stores that line as an `OrderItem` snapshot with no product relation or stock reservation. Admin coupon APIs trim and limit the name to 255 characters. Migration `20261217_arbitrary_coupon_gifts` carries forward legacy product gift names before removing the product foreign key.

For local visual catalog work, `scripts/seed-catalog.mjs` prepares one japa-mala category and illustrative mala sample products from selected images in `public/uploads/`. The configured local database currently exposes 19 demo products across five active categories; all active sample categories/products are temporarily public, with no records deleted or archived. Demo products are documented as sample data but do not show a `TEST` badge on product cards. Run `pnpm db:seed-catalog` to preview replacement counts. Do not pass `--apply` without explicit approval: it replaces local catalog records and detaches product references in order history. The script validates referenced files and refuses non-local database hosts. Never treat sample prices, stock, product attributes, or imagery as approved business data.

### System boundaries

```text
Browser
  └── Next.js storefront and admin UI
        ├── Server-rendered public pages
        ├── Server-side validation and business operations
        ├── Authentication/authorization boundary
        └── Persistence adapter
              └── MySQL

Optional external services (not configured)
  ├── Image storage/CDN
  ├── Payment provider (production not enabled)
  └── Shipping provider
```

Keep provider-specific code behind server-side adapters. The store should be able to operate with a manually fulfilled or COD flow before live online-payment and shipping automation are added.

## 3. Proposed routes

Public page routes:

```text
/
/category/[slug]
/product/[permalink]         # canonical product detail URL; SKU remains a separate identifier
/[slug]                      # legacy product slug; redirects to its canonical permalink
/products/[slug]             # legacy product URL; redirects to its canonical permalink
/search
/cart
/checkout
/orders/[public-reference]
/account                 (only if accounts are approved)
```

Implemented frontend routes:

```text
/
/categories
/category/[slug]
/product/[permalink]
/products/[slug]
/search?q=...
/cart
/profile
/wishlist
/verify-email
/privacy-policy
/shipping-policy
/returns-refunds
/terms-and-conditions
/orders
/orders/[reference]
/sign-in
/sign-up
/admin/homepage
/admin/users
```

The four public policy routes share a responsive `PolicyPage` layout and are linked from the footer. The desktop table of contents remains sticky; on mobile its compact contents control stays in document flow to avoid covering article text. The global reading-progress indicator is offset below the mobile header. Policy pages are clearly marked as drafts where store identity, jurisdiction, shipping terms, or refund details remain unconfirmed.

The sticky storefront header is presentation-only over the existing catalogue, account, cart, wishlist, search, and admin-session logic. `SiteHeader` receives the existing server-loaded category list, renders a 32px announcement and 72px three-zone main bar on desktop, moves category navigation into the center grid zone, and keeps search/actions in the right zone. A data-driven overlay mega-menu shows category square images and piece counts. Unified counter badges sit over the heart/bag icons. At 40px scroll, the header uses a solid blurred surface and shrinks to 60px while the announcement collapses. Below 1280px the center category nav becomes a full-screen scroll-locked mobile menu with categories, wishlist/account, and policy links. Search retains its debounced suggestion API and expanding desktop field/full-screen mobile sheet. The search service ranks products with typo-tolerant token matching, parses rupee price bounds, and searches active categories plus public informational and policy routes. Suggestions and `/search` show these result kinds together; `/api/products` applies the same fuzzy text and price filters while loading more products. Desktop product suggestions retain square thumbnails, category, and price. Search results retain interactive price/availability filters and sorting; filter chips wrap to fit the available width. The category directory renders all active categories and links each card to its category page. Category product grids display two columns on mobile and four from 900px, while shared search and discovery grids keep their own responsive column rules.

The cart uses a React context provider and browser localStorage. It stores product IDs, slugs for resolving current product data, SKU values for product identification, and display-only previews; current public product data is fetched before prices are shown. Product links use `/product/{permalink}`, while legacy SKU links resolve to the product's current permalink. The bag and mini-cart show free-delivery progress based on the sample shipping threshold; the mini-cart fetches current catalogue prices, and the checkout server quote remains authoritative. Successful add-to-bag actions can animate a short bead trail from the clicked control to the cart; the cart count bumps once. Search suggestions use a bounded public route. The homepage hero passes active categories from the server-side `listStoreCategories()` loader to `ScatteredCategoryWall`. It displays up to ten category cards on desktop and six on mobile, with links directly to `/category/{slug}`; product and cart actions remain in the collection sections below. The category hero uses the existing scattered-card visual styles and occupies one viewport. The prior `ScatteredProductWall` component remains in the codebase but is no longer rendered on the homepage. Wall styles are namespaced in `app/scattered-product-wall.css`, imported by `app/globals.css`. The unused admin-managed homepage carousel controls and write API were removed; the legacy slide table and existing records are retained. `/admin/homepage` redirects to `/admin`. Existing `homepageFeature` setting data is retained but no longer read or written. Product carousels stream independently without a route-wide or carousel skeleton, and product images are lazy-loaded. Product descriptions are stored as plain text with safe basic Markdown syntax; the admin create/edit forms provide a Write/Preview toggle, and product-detail and quick-view components render the same formatting without raw HTML. Short product descriptions are separate from long descriptions. Product weight, dimensions, and country of origin appear in product details. Admin product forms include HSN, supported GST rates, a unique editable permalink, SEO title, and snippet description with a search-result preview. The listed product price is GST-inclusive; the server snapshots the item tax split after order creation and displays it on customer order bills and in admin order details, not during checkout. Description text and Markdown subheadings are intentionally smaller than the product title. Storefront route changes fade in; admin, checkout, and order routes do not animate. Scroll reveals, bead orbit, and product-card lift respect reduced-motion preferences. The product route retains its product-specific skeleton. All active sample categories/products are temporarily included in category/search pagination, product pages, wishlist, and checkout; after sample cleanup, restore japa-mala-only scoping. Category/search pages initially fetch at most 24 products and request later pages through `/api/products` when the end-of-list sentinel approaches the viewport. List responses select at most four ordered image records per product; product details load their full gallery. Price/in-stock filter chips and sort update query parameters and restore on browser back/forward. Product cards reveal as they approach the viewport, provide quantity controls for existing cart lines, show a reduced-motion-aware desktop hover crossfade to a second image, and open a product-gallery quick view. Product detail pages retain the pre-redesign gallery and commerce flows, including mobile swipe, desktop thumbnails, and the native zoom dialog with selectable thumbnails. The attempted “Hold It Up” sticky stage, scroll-linked gallery, desktop loupe, animated feedback, and always-visible mobile buy bar were reverted at the user's request; cart, wishlist, product, and review behavior is unchanged. Wishlist and share actions overlay the product image. Compact Add to bag and Buy now controls are provided; Buy now adds the item to the existing bag before navigating to checkout. Product detail pages show only approved onsite reviews. Review submission requires a verified customer account with a paid, fulfilled order containing that product; customers may submit one review per product, and rejected reviews can be revised. Admin approval is required before publication. Approved test reviews retain a public `TEST` pill, but admin review cards do not show that badge. Google ratings and unapproved third-party content are omitted. Complementary suggestions use active catalogue products. Recently viewed uses browser localStorage.

Admin product rows expose a Copy action that opens the new-product form with the source listing's editable fields and existing image paths. The SKU receives the next available numeric suffix in parentheses, duplicate names get a unique URL slug, and the copy starts as a draft. The create API accepts existing image paths only when they belong to the selected source listing; regular uploaded paths are also accepted. Product create/update APIs likewise allow only valid uploads or images already attached to the product being edited. The create and edit forms can clear all selected images before saving, while both client and server require at least one image. Create-form errors are summarized above the form and attached to the corresponding fields, including nested image errors. The current wall uses ten desktop and six mobile cards; the near-opaque header stays above it, and the active card rises above its siblings, superseding the older count and header description above.
The sign-in and sign-up routes use self-hosted Better Auth through the same-origin `/api/auth` route and Prisma's MySQL adapter. Public registration is constrained to the customer role. Account creation does not require immediate verification or send an OTP until requested. Unverified customers can sign in, and signup/profile/checkout link to the dedicated `/verify-email` page to request or submit a six-digit code through six sequentially enabled input fields. Checkout pages and customer order APIs enforce verification server-side. The app requires `DATABASE_URL` and a 32-character `BETTER_AUTH_SECRET`; the secret is local/server-only.

The broader editorial motion foundation uses Lenis plus GSAP/ScrollTrigger for smooth-scroll coordination, reveals, header/card interactions, counters, preloader, chapter navigation, and trust marquee. The root `<html>` enables Next.js 16's `data-scroll-behavior="smooth"` route-transition override; Lenis stops inertia on internal navigation and resets after pathname changes so wheel scrolling remains synchronized with browser scroll restoration. The homepage's Counting Ring replaces the five stacked collection rows with a pinned large-desktop collection explorer, a 108-bead SVG ring, reversible scroll stops, product-card fans, an SVG progress thread, and a desktop-only Drag/View cursor; mobile, tablet, reduced-motion, and no-JavaScript users get the unpinned collection rail and stacked product sections. Four-product desktop fans use one horizontal row, while six-item fans (five products and a View all card) use larger cards in a repositioned 3×2 grid, leaving the bottom product controls above the bead-thread overlay. Browser checks at 1200×720 confirm all six cards fit and all five Add to bag targets remain unobscured. It reuses the existing product and commerce components without changing catalogue APIs or schemas. Counting Ring timing and easing values are centralized in `components/store/motion-config.ts`, while its layout styles are in `app/counting-ring.css`. The scattered product wall itself uses CSS/browser APIs and its own single RAF loop rather than GSAP/Flip. The separate bead-ring illustration uses a dynamically imported React Three Fiber scene with Three.js instanced meshes for warm and gold malas. It mounts only while in view, caps device pixel ratio at 2, uses a reduced bead count for coarse pointers, and falls back to SVG when WebGL is unavailable or reduced motion is requested. R3F disposes scene resources on unmount. Global motion speeds remain centralized in `app/store-motion.css`.

Customer account access is represented by `User.isDisabled` and `User.isDeleted`; these flags are never accepted from public registration. Better Auth's session-creation hook rejects disabled/deleted accounts, while protected admin/customer handlers also check the persisted flags. Admins can search customer accounts, resend a six-digit verification OTP, disable/restore accounts (disabling revokes sessions), and delete accounts. Customers can self-delete after typing `DELETE`. Deletion removes credentials, sessions, addresses, wishlist rows, reviews, and OTP records. If orders exist, the account becomes a disabled anonymized tombstone; identifying order snapshots and free-text service-request details are scrubbed, while order, item, payment, and workflow records remain. Accounts without orders are hard-deleted. Legal/accounting retention requirements must be verified before production.

The `/admin` page and `/api/admin/*` routes require a server-verified administrator session. Admin routes render one admin-only full-width header with the brand, storefront link, and notification dropdown; storefront chrome is suppressed there. The responsive admin area includes overview metrics, a New dropdown for product/category creation, searchable product, category, and customer management, and shared numbered list pagination with result ranges and 10/25/50/100 page sizes. Customer accounts use server pagination and a responsive table; product/category/order/review/request/notification lists paginate their loaded records, with existing order/review/request/notification feeds capped at their latest 100 records. Product management also includes quick price, stock, category, and tag edits; the server validates that active products remain assigned to an active category. Dedicated product editing and category creation, lifecycle controls, and guarded deletion are available. Review moderation, order-service-request review, and a Store settings page anchored at the bottom of the sidebar are included. The admin orders page shows recent order/payment/fulfilment metrics, supports text search and status filters, expands customer/address/item/totals details, and lets admins add, replace, or clear an HTTPS tracking URL; supported order and tracking updates remain server-validated. Admin order details include the saved HSN, GST rate, taxable value, and tax amount from each order-item snapshot. Customer order details return the saved tracking URL only to the order owner and show the same tax breakdown on the post-order bill. No carrier API synchronization or delivery status polling is configured. COD cash is recorded after fulfilment. Unpaid online orders are excluded from the fulfilment queue until paid or expired. Notifications include actionable orders, pending reviews, and pending service requests; counts are derived from record state rather than a notification table. Razorpay checkout, server-side verification, and webhook routes exist, but sandbox/payment-flow verification remains pending. Admin price/MRP inputs and storefront price displays use rupees; the database continues storing integer paise. Product images can be reordered before creation and are persisted using their position. Optional product tags are stored as normalized JSON arrays, edited as comma-separated values, matched during product search, and emitted as product-page metadata keywords. Product detail pages use `/product/[permalink]` as the canonical route, while unique SKU remains the product identifier; old root-level slug URLs and `/products/[slug]` permanently redirect to the canonical permalink, and `/product/{sku}` remains a redirect-compatible lookup. Product slugs that collide with reserved app routes are rejected. Product/category/review/order-request/user inputs are validated at server boundaries; mutation routes require same-origin requests. Public catalogue APIs expose all active categories/products and support bounded search and pagination during the sample-data phase. Wishlist, address, and order-request mutations require same-origin requests and verified sessions; order requests are owner-scoped and locked with their order before transitions. Saved address queries and deletion are owner-scoped; the three-address limit is checked transactionally. The `/api/wishlist/sync` endpoint accepts a bounded list of product IDs and inserts only active products with conflict-safe semantics. Development image uploads accept JPEG, PNG, or WebP up to 5 MB and write generated filenames to `public/uploads/`; production uploads return 503 until persistent storage is selected.

Admin page routes:

```text
/admin
/admin/categories
/admin/categories/new
/admin/products
/admin/products/new
/admin/products/[id]/edit
/admin/order-requests
/admin/notifications
/admin/reviews
/admin/settings
/admin/homepage
/admin/users
```

The `/admin` sidebar links to overview, products, categories, orders, customers, order requests, reviews, notifications, Homepage, and Store settings (at the bottom). The protected customer APIs are `GET /api/admin/users`, `PATCH/DELETE /api/admin/users/[id]`, and `POST /api/admin/users/[id]/verification`; customer self-deletion uses `DELETE /api/account`. Admin list queries are paginated and exclude deleted customer tombstones. The admin header notification dropdown and `/admin/notifications` page consume the protected `/api/admin/notifications` endpoint. Counts are derived from actionable order states, pending product reviews, and pending order requests; resolving or changing a record’s status clears it from the count. The endpoint returns counts and up to 100 newest combined items, and the admin UI refreshes every minute. No read/unread state or notification table is stored. Admin order listing is currently limited to the latest 100 records; use server pagination if the order volume grows. Customer APIs include owner-scoped `/api/orders`, `/api/orders/[reference]`, `/api/orders/[reference]/payment`, `/api/orders/[reference]/verify`, `/api/orders/[reference]/requests`, and `/api/wishlist` routes; `/api/search/suggestions` returns bounded public suggestions. Admin order-request APIs are `GET /api/admin/order-requests` and `PATCH /api/admin/order-requests/[id]`. Review APIs are `GET/POST /api/products/[slug]/reviews`, `GET /api/admin/reviews` (pending by default; `status=all` includes every moderation state, up to 100 latest records), and `PATCH/DELETE /api/admin/reviews/[id]`. Review deletion requires a same-origin administrator request and is audit logged. Store settings are read through a public checkout config response and edited through the protected `/api/admin/settings` endpoint. The Homepage page uses protected `GET/PATCH /api/admin/homepage` to replace/reorder up to eight carousel slides transactionally. The API does not expose homepage feature content. Header category navigation is omitted on every route; users can discover categories through homepage All Collections, category/search routes, and the footer. The homepage wall uses only active categories marked `showOnHome`, and the additional All Collections band uses the remaining active categories to avoid repeating hero categories; navigation, category pages, search, checkout, wishlist, and sitemap continue to use all active sample categories/products during the current data-cleanup phase; mala-only scope is a follow-up after the user removes the legacy sample catalogue. WhatsApp is the only floating social action and is visible on mobile and desktop; Instagram links to `https://www.instagram.com/vrajwasi.in/` from the footer and a dedicated homepage panel.

Current review-display behavior supersedes the older overview above: the homepage carousel is static demo content labeled as non-customer feedback and does not load customer review records. Product pages retain approved customer reviews. Admin review cards include product image, name, category, SKU, product-editor link, and a test-review marker when applicable.

Possible server endpoint/action responsibilities (final API style should follow the established app patterns):

```text
Catalogue: list/search products, fetch product, list categories
Cart: validate items and quantities, update/remove cart items
Checkout: quote order, create order, retrieve permitted order status
Admin: manage products/categories/stock/orders
Payment: create provider payment intent/order, verify result, receive webhook
```

Homepage scroll behavior: the Counting Ring's pinned stage is kept above following content with a section stacking context. The following mala feature scroll-scrubs its artwork without pinning the viewport. SVG bead positions are rounded to stable values so server-rendered and browser-rendered attributes agree.

Do not expose admin mutation endpoints without server-side authorization. Do not let the browser set the authoritative price, total, discount, stock, role, or payment state.

## 4. Proposed domain model

Model only the entities needed by approved features. This is a conceptual starting point, not a generated schema.

| Entity                         | Purpose and key relationships                                                                                                                                                                                                                                                            |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Category                       | Unique name/slug, description, image reference, active flag, and a `showOnHome` curation flag for the scattered homepage hero. Existing categories remain visible when the flag is added; new categories default off. Has many products. No parent category or nested category relation. |
| Product                        | Unique editable permalink and required unique SKU, name, short/long descriptions, SEO title/snippet, optional normalized tags, price in paise, optional MRP in paise, stock, weight, dimensions, country of origin, HSN, GST rate (0/3/5/18), and active/published flags.                                                                           |
| ProductImage                   | Image URL/key, alt text, ordering, product foreign key.                                                                                                                                                                                                                                  |
| Customer/User                  | Contact/profile, customer/admin role, server-only disabled/deleted flags, and self-hosted Better Auth credentials.                                                                                                                                                                       |
| Session, Account, Verification | Self-hosted Better Auth credentials, sessions, and verification records managed through Prisma.                                                                                                                                                                                          |
| Address                        | Customer address if account features are approved; checkout order should preserve an address snapshot.                                                                                                                                                                                   |
| Cart/CartItem                  | Optional persistence model; associate with a customer or securely managed guest session. Validate cart against current product data at checkout.                                                                                                                                         |
| Order                          | Unique public reference, customer/session association as appropriate, address snapshot, subtotal/discount/shipping/total in paise, coupon code/percent snapshot, order/payment status, inventory reservation expiry, dedicated fulfilment timestamp, and optional administrator-entered tracking URL. |
| Coupon                         | Unique uppercase code, integer percentage discount, minimum subtotal in paise, and active state; past orders preserve the offer used in their order snapshot.                                                                                                                           |
| OrderItem                      | Product reference where available plus name/SKU/permalink/image/price snapshots, quantity, allocated discount, HSN, GST rate, taxable value, and GST paise so product edits do not rewrite invoice history.                                                                                         |
| WishlistItem                   | Unique relation between customer and product; customers can access only their own saved products.                                                                                                                                                                                        |
| ProductReview                  | One review per customer/product, linked to a paid, fulfilled order; rating/body are validated, pending by default, and admin-moderated. A test-data flag drives the public `TEST` pill.                                                                                                  |
| OrderServiceRequest            | Owner-scoped cancellation or return request linked to an order; includes required reason, optional details/question, status, and admin decision timestamps.                                                                                                                              |
| Payment                        | Provider references, amount, and state. Only update to paid after trusted server verification.                                                                                                                                                                                           |
| InventoryTransaction           | Optional audit record for stock changes and order-related deductions/restocks.                                                                                                                                                                                                           |

Optional future models such as product variants or banners should be added only when required. Product reviews, customer addresses, and the approved coupon feature are part of the local schema. For the initial scope, prefer simple products and a single category per product. Variants remain an open business decision.

### Data invariants

- Use integer paise for monetary values; avoid floating-point monetary calculations.
- Product slug and SKU should be unique where applicable.
- Product category is required.
- Historical order items preserve product name and unit-price snapshots.
- Disabling an account revokes sessions and blocks new session creation.
- Account deletion clears credentials and profile data; if orders exist, identifying order/contact snapshots are anonymized while order/payment records remain.
- Stock must not become negative.
- Order creation and stock changes must be transactionally safe when persisted.
- Add indexes based on actual access patterns, such as slug, category, active status, order reference, and order/customer lookup.
- Store image files outside the relational database.

## 5. Data and order flow

1. Public pages read published categories and products from the server.
2. Cart UI holds selected product identifiers and quantities; displayed prices are informational until server recalculation.
3. Checkout submits item identifiers, quantities, and customer-provided delivery details—not trusted totals.
4. Server validates input, fetches current product prices and stock, computes totals, and creates the order safely.
5. Only immediate COD skips online verification. The verify route and signed webhook share a guarded transaction that checks the captured INR amount and provider order. Only its first successful confirmation schedules email. Late captures enter `payment_review` and any remaining reservation is released. An approved cancellation with a captured advance enters `refund_pending` for manual refund of that advance.
6. Cancellation/return requests are tied to the authenticated order owner, validated and locked with the order, then reviewed by an administrator; refunds and return logistics are handled manually.
7. Admin operations require authenticated admin authorization and validate state transitions on the server.
8. Order lookup must avoid exposing private order data from guessable identifiers alone; select a secure reference/token strategy during implementation.

## 6. Security and reliability

- Validate all input on the server and return clear, non-sensitive errors.
- Use secure, maintained authentication if accounts are required; authorize every protected server operation.
- Public registration must not assign or accept privileged roles. Keep first-admin bootstrap restricted and auditable; enforce admin authorization on every server-rendered page, Route Handler, and Server Action.
- Protect session cookies with appropriate secure settings in production.
- Rate-limit abuse-prone routes when backed by a suitable deployment-aware mechanism.
- Prevent cross-site request forgery where relevant to the chosen mutation/auth flow.
- Do not put database credentials, signing secrets, or provider secrets in client bundles.
- Verify payment signatures and webhook authenticity server-side; process events idempotently.
- Recheck inventory and prices at order creation and protect against concurrent overselling.
- Avoid logging passwords, full payment data, access tokens, or unnecessary personal data.
- Use least privilege for deployment credentials and database access.
- Backups, retention, privacy disclosures, and incident handling must be decided before launch.

## 7. Proposed directory direction

Keep the current root-level `app/` structure unless a clear project need warrants a migration. A possible gradual structure:

```text
app/
  (store)/
    page.tsx
    category/[slug]/page.tsx
    products/[slug]/page.tsx
    search/page.tsx
    cart/page.tsx
    profile/page.tsx
    sign-in/page.tsx
    sign-up/page.tsx
    checkout/page.tsx
  admin/
    page.tsx
    products/
    categories/
    orders/
  api/                         # only if Route Handlers are selected
components/
  layout/
  product/
  cart/
  checkout/
  admin/
  ui/
lib/
  validation/
  money/
  data/                        # server-only data access, when needed
  providers/                    # server-only provider adapters, when needed
```

This is guidance, not a mandate to create empty folders. Keep related UI and business logic cohesive, use clear server/client boundaries, and do not duplicate data access.

Current application structure:

```text
app/
  page.tsx
  layout.tsx
  globals.css
  category/[slug]/page.tsx
  products/[slug]/page.tsx
  search/page.tsx
  cart/page.tsx
components/store/
  app-providers.tsx
  account-pages.tsx
  cart-provider.tsx
  cart-view.tsx
  category-grid.tsx
  hero-carousel.tsx
  home-storefront.tsx
  product-card.tsx
  product-detail.tsx
  product-grid.tsx
  site-footer.tsx
  site-header.tsx
components/admin/
  admin-dashboard.tsx
  admin-frame.tsx
  category-manager.tsx
  product-form.tsx
  product-list.tsx
lib/catalog.ts
lib/store-data.ts
public/products/                 # temporary local SVG illustrations
public/uploads/                  # ignored local development uploads
```

The customer profile is composed by `ProfileShell`, with hash-linked section state in the browser URL and conditional rendering of the selected section so inactive account data is not kept in hidden animation layers. `OrderThread` reads existing customer orders and links each card to its existing order detail route; `Pinboard` uses the current wishlist and cart providers, with drag positions limited to the desktop presentation. Address editing continues through the owner-scoped address APIs and existing Zod schema. Product review submission remains on eligible product pages; the account currently has no separate review-management section.

## 8. Scaling and operations

For approximately 1,000 visits per day, begin with a single deployed Next.js application, managed relational database, optimized images, and measured caching. Daily traffic does not establish peak simultaneous traffic; load-test likely peak journeys before launch. Do not add Redis, microservices, Kubernetes, or a queue until a measured requirement justifies one.

## 9. Local auth setup

1. Copy `.env.example` to `.env.local`, set `DATABASE_URL` to the local MySQL database, and set `BETTER_AUTH_SECRET` to a random secret of at least 32 characters. `prisma.config.ts` loads `.env.local` for Prisma CLI commands.
2. Run `pnpm db:migrate` to apply migrations. It skips client generation to avoid replacing Prisma's Windows query-engine binary while the dev server is running; run `pnpm db:generate` separately after schema changes.
3. Configure `SMTP_USER` and `SMTP_PASSWORD` for Hostinger Email. `SMTP_HOST` defaults to `smtp.hostinger.com`, `SMTP_PORT` defaults to `465` (implicit TLS), and `SMTP_FROM` defaults to the authenticated mailbox. In local development, email messages are captured under `.local-mail/` when SMTP credentials are absent.
4. Promote the already verified account with `pnpm auth:promote-admin -- <verified-account-email>`.
5. Apply MySQL migrations with `pnpm db:migrate`, confirm `/api/health` reports the database as `ok`, then sign in, open `/admin`, create a category, and add/publish a product. Configure persistent upload storage before production; local development saves uploads under ignored `public/uploads/`.

Production email delivery and password recovery require the Hostinger SMTP settings and a real delivery check. Persistent image uploads require a writable `HOSTINGER_UPLOAD_DIR` on storage that survives deployments. Application hosting and order/admin end-to-end verification remain outstanding. Apply and verify the configured MySQL migrations before database-backed app routes are considered ready.
