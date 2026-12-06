# Architecture and project structure

## 1. Current baseline

The workspace has a storefront and a small protected admin area in the existing Next.js App Router project. The package manifest includes Next.js, React, TypeScript, Tailwind CSS, Astryx core/neutral theme, StyleX, Better Auth, Prisma, Zod, Three.js, and React Three Fiber. Public pages use PostgreSQL catalogue data when `DATABASE_URL` is configured and local sample data otherwise. The cart persists product IDs and slugs in browser localStorage, then resolves current product details from the public product API. User/auth, catalogue, order, wishlist, address, product-review, order-service-request, and store-setting models are implemented; all local migrations are applied. COD and Razorpay checkout/verification/webhook code exist; production payment and shipping integrations are not enabled or verified.

Do not assume the future directory tree below already exists. Extend the existing project incrementally and preserve its established configuration.

## 2. Proposed initial architecture

Use one Next.js application for the public storefront, admin UI, and server-side operations. Render public catalogue pages on the server for SEO and efficient initial loads. Add client components only for interactive behavior such as search controls, quantity selection, image upload, and cart interaction.

Keep authoritative business rules, pricing, inventory checks, order/payment state transitions, authorization, and provider secrets on the server. Browser JavaScript is inspectable, so client components should contain only the UI interactions and state needed for the experience; they must never be treated as a security or business-rule boundary.

Approved local backend foundation: keep server work in the existing Next.js app with Route Handlers, use PostgreSQL with Prisma, validate server inputs with Zod, and use Better Auth for email/password accounts and sessions. The schema includes user/auth, customer address, category, product, product-image, order/order-item, wishlist-item, product-review, order-service-request, and generic store-setting models. Saved customer addresses are limited to three and use owner-scoped APIs. The guest wishlist is browser-local and is merged idempotently into the account wishlist after sign-in. All active sample categories/products are temporarily public and eligible for wishlist/checkout; restore japa-mala-only scoping after sample data is removed. No hosted provider is configured. Email verification uses Better Auth's six-digit email OTP plugin; accounts can be created and signed into before verification, and the customer can request a code immediately or later from the profile. Checkout pages and customer order APIs require a verified account. OTP messages use Resend when both `RESEND_API_KEY` and `RESEND_FROM_EMAIL` are configured, and otherwise use ignored `.local-mail/` capture during development. Production email and password recovery are not configured until a verified sender and production secrets are supplied.

Store settings use a protected admin Route Handler and a generic JSON key/value table. Cash on delivery is disabled by default and must be enabled in `/admin/settings`; the order API rechecks this setting server-side. COD orders enter the admin fulfilment queue as confirmed but remain unpaid until an administrator records cash collection after fulfilment. Pending Razorpay orders can be retried from the customer order-detail page while their inventory reservation is active; expiry cancels the unpaid order and releases reserved stock, and these orders are excluded from fulfilment operations. Expiry is applied when relevant order, payment, or checkout requests run; no scheduled cleanup job is configured. Customers can submit cancellation requests before fulfilment or return requests within the configurable window (default 7 days) after fulfilment; both require a reason and accept optional details/questions. Admin decisions, refunds, and return logistics are manual. The return cutoff uses a dedicated `fulfilledAt` timestamp rather than mutable `updatedAt`.

For admin access, the proposed bootstrap is a restricted operator-run command that promotes an already verified account. Later admin additions should use expiring, single-use invitations issued by an authorized admin. Public registration must always create customer accounts and must never accept client-supplied roles.

The current UI uses `components/store/` for the storefront shell, reusable UI and cart state, `lib/store-data.ts` for temporary catalogue content, and route segments inside `app/`. Astryx provides the current theme and accessible UI primitives; Tailwind and local CSS provide the storefront-specific layout and visual identity. Local SVG illustrations are temporary placeholders, not approved product photography. A floating social dock is rendered outside `/admin`; its Instagram, Facebook, and YouTube controls remain disabled until official profile URLs are provided.

For local visual catalog work, `scripts/seed-catalog.mjs` prepares one japa-mala category and illustrative mala sample products from selected images in `public/uploads/`. The configured local database currently exposes 19 demo products across five active categories; all active sample categories/products are temporarily public, with no records deleted or archived. Demo products show a `TEST` badge. Run `pnpm db:seed-catalog` to preview replacement counts. Do not pass `--apply` without explicit approval: it replaces local catalog records and detaches product references in order history. The script validates referenced files and refuses non-local database hosts. Never treat sample prices, stock, product attributes, or imagery as approved business data.

### System boundaries

```text
Browser
  └── Next.js storefront and admin UI
        ├── Server-rendered public pages
        ├── Server-side validation and business operations
        ├── Authentication/authorization boundary
        └── Persistence adapter
              └── PostgreSQL (local development configured)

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
/product/[sku]               # canonical product detail URL
/[slug]                      # legacy product slug; redirects to SKU route
/products/[slug]             # legacy product URL; redirects to SKU route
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
/product/[sku]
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

The four public policy routes share a responsive `PolicyPage` layout and are linked from the footer. They are clearly marked as drafts where store identity, jurisdiction, shipping terms, or refund details remain unconfirmed.

The sticky storefront header uses a near-opaque blurred surface and a compact, 30px-tall dark-green category strip with evenly spaced links and a bottom border. It shows up to two category links on phones, four on tablets, and five on larger screens, followed by `/categories`. Desktop search uses the added header space for debounced product suggestions with square thumbnails, category and price, plus a link to the dedicated `/search` results page. Search results retain interactive price/availability filters and sorting; filter chips wrap to fit the available width. The category directory renders all active categories and links each card to its category page.

The cart uses a React context provider and browser localStorage. It stores product IDs, slugs for resolving current product data, SKU values for product links, and display-only previews; current public product data is fetched before prices are shown. The bag and mini-cart show free-delivery progress based on the sample shipping threshold; the mini-cart fetches current catalogue prices, and the checkout server quote remains authoritative. Successful add-to-bag actions can animate a short bead trail from the clicked control to the cart; the cart count bumps once. Search suggestions use a bounded public route. The homepage contains a code-owned introduction, bead-orbit artwork, product/category collections, static feature callout, and an editorial band immediately above the footer. Only the image-only banner carousel is dynamic and admin-managed. The carousel supports autoplay, play/pause, previous/next controls, keyboard navigation, and reduced-motion handling. Product carousels stream independently without a route-wide or carousel skeleton, and product images are lazy-loaded. Existing `homepageFeature` setting data is retained but no longer read or written. Product descriptions are stored as plain text with safe basic Markdown syntax; the admin create/edit forms provide a Write/Preview toggle, and product-detail and quick-view components render the same formatting without raw HTML. Description text and Markdown subheadings are intentionally smaller than the product title. Storefront route changes fade in; admin, checkout, and order routes do not animate. Scroll reveals, hero-image drift, bead orbit, and product-card lift respect reduced-motion preferences. The SKU product route retains its product-specific skeleton. All active sample categories/products are temporarily included in category/search pagination, product pages, wishlist, and checkout; after sample cleanup, restore japa-mala-only scoping. Category/search pages initially fetch at most 24 products and request later pages through `/api/products` when the end-of-list sentinel approaches the viewport. List responses select at most four ordered image records per product; product details load their full gallery. Price/in-stock filter chips and sort update query parameters and restore on browser back/forward. Product cards reveal as they approach the viewport, provide quantity controls for existing cart lines, show a reduced-motion-aware desktop hover crossfade to a second image, and open a product-gallery quick view. Product detail galleries support mobile swipe and a native zoom dialog with selectable thumbnails and pointer-driven square magnification. Wishlist and share actions overlay the product image. Compact Add to bag and Buy now controls are provided; Buy now adds the item to the existing bag before navigating to checkout. Product detail pages show only approved onsite reviews. Review submission requires a verified customer account with a paid, fulfilled order containing that product; customers may submit one review per product, and rejected reviews can be revised. Admin approval is required before publication. Approved test reviews retain a public `TEST` pill, but admin review cards do not show that badge. Google ratings and unapproved third-party content are omitted. Complementary suggestions use active catalogue products. Recently viewed uses browser localStorage.
The sign-in and sign-up routes call Better Auth. Public registration is constrained to the customer role. Account creation does not require immediate verification or send an OTP until requested. Unverified customers can sign in, and signup/profile/checkout link to the dedicated `/verify-email` page to request or submit a six-digit code through six sequentially enabled input fields. Checkout pages and customer order APIs enforce verification server-side. The profile route reads the current server session. Wishlist mutations and order reads are scoped to the customer session. These flows need a local PostgreSQL URL and auth secret; local email capture is not a production mail service.

Homepage motion uses CSS and browser APIs for reveals, carousel parallax/progress, header/card interactions, and counters. A dynamically imported React Three Fiber scene uses Three.js instanced meshes for the warm and gold mala rings. It mounts only while the scene is in view, caps device pixel ratio at 2, uses a reduced bead count for coarse pointers, and falls back to the existing SVG when WebGL is unavailable or reduced motion is requested. R3F disposes scene resources on unmount. Timing/easing and 3D motion speeds are centralized in `app/store-motion.css`; no smooth-scroll or general-purpose animation dependency was added.

Customer account access is represented by `User.isDisabled` and `User.isDeleted`; these flags are never accepted from public registration. Better Auth's session-creation hook rejects disabled/deleted accounts, while protected admin/customer handlers also check the persisted flags. Admins can search customer accounts, resend a six-digit verification OTP, disable/restore accounts (disabling revokes sessions), and delete accounts. Customers can self-delete after typing `DELETE`. Deletion removes credentials, sessions, addresses, wishlist rows, reviews, and OTP records. If orders exist, the account becomes a disabled anonymized tombstone; identifying order snapshots and free-text service-request details are scrubbed, while order, item, payment, and workflow records remain. Accounts without orders are hard-deleted. Legal/accounting retention requirements must be verified before production.

The `/admin` page and `/api/admin/*` routes require a server-verified administrator session. Admin routes render one admin-only full-width header with the brand, storefront link, and notification dropdown; storefront chrome is suppressed there. The responsive admin area includes overview metrics, a New dropdown for product/category creation, searchable product, category, and customer management, and shared numbered list pagination with result ranges and 10/25/50/100 page sizes. Customer accounts use server pagination and a responsive table; product/category/order/review/request/notification lists paginate their loaded records, with existing order/review/request/notification feeds capped at their latest 100 records. Product management also includes quick price/stock edits, dedicated product editing and category creation, lifecycle controls, and guarded deletion. Review moderation, order-service-request review, and a Store settings page anchored at the bottom of the sidebar are included. The admin orders page shows recent order/payment/fulfilment metrics, supports text search and status filters, and expands customer/address/item/totals details; supported order status transitions remain server-validated. COD cash is recorded after fulfilment. Unpaid online orders are excluded from the fulfilment queue until paid or expired. Notifications include actionable orders, pending reviews, and pending service requests; counts are derived from record state rather than a notification table. Razorpay checkout, server-side verification, and webhook routes exist, but sandbox/payment-flow verification remains pending. Admin price/MRP inputs and storefront price displays use rupees; the database continues storing integer paise. Product images can be reordered before creation and are persisted using their position. Optional product tags are stored as normalized PostgreSQL text arrays, edited as comma-separated values, matched during product search, and emitted as product-page metadata keywords. Product detail pages use `/product/[sku]` as the canonical route; old root-level slug URLs and `/products/[slug]` permanently redirect to it. Product slugs that collide with reserved app routes are rejected. Product/category/review/order-request/user inputs are validated at server boundaries; mutation routes require same-origin requests. Public catalogue APIs expose all active categories/products and support bounded search and pagination during the sample-data phase. Wishlist, address, and order-request mutations require same-origin requests and verified sessions; order requests are owner-scoped and locked with their order before transitions. Saved address queries and deletion are owner-scoped; the three-address limit is checked transactionally. The `/api/wishlist/sync` endpoint accepts a bounded list of product IDs and inserts only active products with conflict-safe semantics. Development image uploads accept JPEG, PNG, or WebP up to 5 MB and write generated filenames to `public/uploads/`; production uploads return 503 until persistent storage is selected.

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

The `/admin` sidebar links to overview, products, categories, orders, customers, order requests, reviews, notifications, Homepage, and Store settings (at the bottom). The protected customer APIs are `GET /api/admin/users`, `PATCH/DELETE /api/admin/users/[id]`, and `POST /api/admin/users/[id]/verification`; customer self-deletion uses `DELETE /api/account`. Admin list queries are paginated and exclude deleted customer tombstones. The admin header notification dropdown and `/admin/notifications` page consume the protected `/api/admin/notifications` endpoint. Counts are derived from actionable order states, pending product reviews, and pending order requests; resolving or changing a record’s status clears it from the count. The endpoint returns counts and up to 100 newest combined items, and the admin UI refreshes every minute. No read/unread state or notification table is stored. Admin order listing is currently limited to the latest 100 records; use server pagination if the order volume grows. Customer APIs include owner-scoped `/api/orders`, `/api/orders/[reference]`, `/api/orders/[reference]/payment`, `/api/orders/[reference]/verify`, `/api/orders/[reference]/requests`, and `/api/wishlist` routes; `/api/search/suggestions` returns bounded public suggestions. Admin order-request APIs are `GET /api/admin/order-requests` and `PATCH /api/admin/order-requests/[id]`. Review APIs are `GET/POST /api/products/[slug]/reviews`, `GET /api/admin/reviews`, and `PATCH /api/admin/reviews/[id]`. Store settings are read through a public checkout config response and edited through the protected `/api/admin/settings` endpoint. The Homepage page uses protected `GET/PATCH /api/admin/homepage` to replace/reorder up to eight carousel slides transactionally. The API does not expose homepage feature content. The storefront header groups dynamic categories in a dropdown. The header and footer category links, homepage, category pages, root-level product pages, search, wishlist, checkout, and sitemap include all active sample categories/products during the current data-cleanup phase; mala-only scope is a follow-up after the user removes the legacy sample catalogue. Social footer entries are `#` placeholders until real profile URLs are supplied.

Possible server endpoint/action responsibilities (final API style should follow the established app patterns):

```text
Catalogue: list/search products, fetch product, list categories
Cart: validate items and quantities, update/remove cart items
Checkout: quote order, create order, retrieve permitted order status
Admin: manage products/categories/stock/orders
Payment: create provider payment intent/order, verify result, receive webhook
```

Do not expose admin mutation endpoints without server-side authorization. Do not let the browser set the authoritative price, total, discount, stock, role, or payment state.

## 4. Proposed domain model

Model only the entities needed by approved features. This is a conceptual starting point, not a generated schema.

| Entity | Purpose and key relationships |
| --- | --- |
| Category | Unique name/slug, description, image reference, active flag, display order. Has many products. No parent category or nested category relation. |
| Product | Unique slug and required unique SKU, name, description, optional normalized tags, price in paise, optional MRP in paise, stock, active/published flags, category foreign key. Belongs to exactly one category. |
| ProductImage | Image URL/key, alt text, ordering, product foreign key. |
| Customer/User | Contact/profile, customer/admin role, and server-only disabled/deleted flags. Better Auth stores credentials securely and manages sessions; never store plaintext passwords. |
| Session, Account, Verification | Better Auth persistence models required for authentication and session management. Local verification uses a private file-based mail capture; production delivery is pending. |
| Address | Customer address if account features are approved; checkout order should preserve an address snapshot. |
| Cart/CartItem | Optional persistence model; associate with a customer or securely managed guest session. Validate cart against current product data at checkout. |
| Order | Unique public reference, customer/session association as appropriate, address snapshot, totals in paise, order/payment status, inventory reservation expiry, and a dedicated fulfilment timestamp. |
| OrderItem | Product reference where available plus name/SKU/image/price snapshots and quantity, so product edits do not rewrite order history; customer and admin order views render the saved square image. |
| WishlistItem | Unique relation between customer and product; customers can access only their own saved products. |
| ProductReview | One review per customer/product, linked to a paid, fulfilled order; rating/body are validated, pending by default, and admin-moderated. A test-data flag drives the public `TEST` pill. |
| OrderServiceRequest | Owner-scoped cancellation or return request linked to an order; includes required reason, optional details/question, status, and admin decision timestamps. |
| Payment | Provider references, amount, and state. Only update to paid after trusted server verification. |
| InventoryTransaction | Optional audit record for stock changes and order-related deductions/restocks. |

Optional future models such as coupons, product variants, or banners should be added only when required. Product reviews and customer addresses are already part of the local schema. For the initial scope, prefer simple products and a single category per product. Variants remain an open business decision.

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
5. COD orders enter the fulfilment queue as confirmed but unpaid; online orders remain pending and retryable until payment verification succeeds or the stock reservation expires and is released.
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

## 8. Scaling and operations

For approximately 1,000 visits per day, begin with a single deployed Next.js application, managed relational database, optimized images, and measured caching. Daily traffic does not establish peak simultaneous traffic; load-test likely peak journeys before launch. Do not add Redis, microservices, Kubernetes, or a queue until a measured requirement justifies one.

## 9. Local auth setup

1. Copy `.env.example` to `.env.local` and set `DATABASE_URL` to a local PostgreSQL database, `BETTER_AUTH_URL` to the local app origin, and `BETTER_AUTH_SECRET` to a randomly generated secret of at least 32 characters. `prisma.config.ts` loads `.env.local` for Prisma CLI commands.
2. Run `pnpm db:migrate` to apply migrations. It skips client generation to avoid replacing Prisma's Windows query-engine binary while the dev server is running; run `pnpm db:generate` separately after schema changes.
3. Configure `RESEND_API_KEY` and `RESEND_FROM_EMAIL` to deliver OTPs through Resend; in local development, if either is missing, open the private OTP message saved in `.local-mail/` and enter its six-digit code in the app.
4. Promote the already verified account with `pnpm auth:promote-admin -- <verified-account-email>`.
5. Sign in, open `/admin`, create a category, and add/publish a product. In local development, image uploads go to ignored `public/uploads/`.

Production email delivery, password recovery, a hosted database, persistent image storage, and order/admin workflows are not included in this local foundation.
