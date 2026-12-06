# Decisions and open questions

Use this log for durable project choices. Add a dated entry when a decision is actually made; do not treat a recommendation or AI suggestion as approval.

## Confirmed decisions

| Date | Decision | Rationale |
| --- | --- | --- |
| 2026-12-06 | Use CSS/browser APIs for homepage motion and dynamically load React Three Fiber + Three.js only for the in-view decorative mala; retain static SVG fallback and disable the 3D motion for reduced-motion preferences. | Delivers the requested real 3D bead ring without replacing the existing React/Next.js UI or loading a WebGL scene when it is off-screen; timing and motion speeds remain centrally configurable. |
| 2026-12-05 | Store optional product tags as normalized lowercase PostgreSQL text arrays; accept comma-separated admin input and use tags for search and product metadata. Standardize admin list controls on 10/25/50/100 rows with numbered pagination. | Arrays support exact keyword matching and efficient PostgreSQL GIN indexing; normalized/deduplicated tags avoid duplicate search terms. The shared pagination pattern makes long admin lists easier to scan consistently. |
| 2026-12-05 | Show a dark-green category bar on non-home storefront pages, with responsive limits of two mobile, four tablet, and five desktop category links followed by an all-categories page. | Keeps the header compact on smaller screens while retaining a direct route to every active category. |
| 2026-12-03 | Use the existing Next.js App Router project with React, TypeScript, Tailwind CSS, and pnpm as the starting point. | These are already present in the workspace; switching frameworks would add work without a stated need. |
| 2026-12-03 | Product organization has one category level and no subcategories. | Explicit project requirement. |
| 2026-12-03 | Use vrajwasi.in only as inspiration for the type of shopping flow; create original branding, layout, copy, and imagery. | Keeps the business reference while avoiding copying protected material. |
| 2026-12-03 | Build incrementally, beginning with a mock-data storefront and not claiming planned services are already implemented. | Keeps work reviewable and avoids premature infrastructure or live-service setup. |
| 2026-12-03 | Tailwind CSS is the primary styling approach; use CSS variables for design tokens and plain CSS sparingly. | Matches the supplied styling guidance and the existing Tailwind setup. |
| 2026-12-03 | Use Astryx core and its neutral theme for accessible UI primitives and the banner carousel, with Tailwind for the store-specific design. | The user requested the Astryx repository as a UI reference; its published API supports React 19 and Tailwind integration. The stable npm release available during setup was `0.7.17`. |
| 2026-12-03 | Build mobile-first page styles and use local SVG illustrations as temporary product-image placeholders. | User explicitly required responsive mobile-first pages and placeholder images until real assets are provided. |
| 2026-12-03 | Use browser-local React context/localStorage for the current prototype cart; keep checkout disabled. | No database/backend or fulfillment decisions have been approved, so the current UI must not imply real order processing. |
| 2026-12-03 | Add profile, sign-in, and sign-up screens as a frontend-only preview; keep credential fields disabled until an authentication provider and account policy are approved. | The requested screens can be reviewed without collecting passwords or implying that sign-in or account storage works. |
| 2026-12-03 | Approve a local backend foundation using Next.js Route Handlers, PostgreSQL + Prisma, Better Auth, and Zod; do not select or configure hosting/database services yet. | The user approved local code and dependencies while explicitly deferring the PostgreSQL provider. |
| 2026-12-03 | Allow guest browsing but require a customer account before purchase; use email/password accounts for the initial implementation. | The user confirmed the account policy and authentication method. |
| 2026-12-03 | Restrict initial admin provisioning to an operator-run promotion of an already email-verified account. | The user selected this bootstrap approach; public signup must remain customer-only. |
| 2026-12-03 | Replace preview-only account forms with Better Auth email/password flows and require customer email verification. | The user approved real local authentication; local verification messages are captured as ignored files until an email provider is selected. |
| 2026-12-05 | Allow account creation and sign-in before email verification; request a six-digit OTP now or later from the profile, but require verification before checkout and customer order APIs. | Keeps account setup in a separate first step while preserving a server-enforced verification gate for purchases. |
| 2026-12-05 | Use a dedicated `/verify-email` page for OTP entry, linked from signup, profile, and the checkout gate. | Keeps verification focused and leaves the account/profile flow usable before and after verification. |
| 2026-12-03 | Build a small server-authorized admin panel for catalogue/category management and keep image uploads local-only. | The user requested a simple panel for one or two operators and asked to reach product upload without choosing a paid image service. |
| 2026-12-03 | Use root-level product slugs (for example `/tulsi-mala`), require a unique SKU for each product, and display/edit price and MRP in rupees while storing integer paise. | The user requested shorter product URLs, unique SKUs, rupee currency handling, and clear price/MRP fields. |
| 2026-12-03 | Allow product-image reordering before save. | Lets catalogue managers choose the product gallery order. |
| 2026-12-03 | Require at least one product image and render product/category images in square 1:1 frames using `object-fit: cover` without inset padding. | The user requested compulsory product imagery and consistent, full-bleed square image presentation. Non-square source images are cropped at display time rather than distorted. |
| 2026-12-03 | Keep authoritative business logic and secrets server-side; ship only necessary UI interaction code to browsers. | Browser-delivered JavaScript can be inspected and is never a trust boundary. |
| 2026-12-03 | Persist wishlist items per verified customer account; keep recently viewed products in browser localStorage and show only server-recorded order status. | Wishlist must follow the customer across sessions, while browsing history is lightweight and private to the browser; carrier tracking is not available before fulfillment integration. |
| 2026-12-03 | Store guest wishlist data locally and merge validated active product IDs into the customer wishlist after sign-in; allow up to three saved delivery addresses. | Preserves guest browsing without treating browser data as authoritative, and supports a small, server-owned address book. Shipping serviceability/ETA and notification delivery remain gated on provider and policy choices. |
| 2026-12-04 | Limit public catalogue discovery and checkout to japa-mala categories; retain old local demo catalogue records without deleting them. Keep the current Morrow name temporarily. | The user changed the product focus to japa malas only and said they will change the current name later. Hiding non-mala records is reversible and avoids destructive database changes. |
| 2026-12-04 | Temporarily display and allow ordering across all active sample categories/products without altering the database; restore mala-only public/order scoping after the user removes the sample data. | The user confirmed the final store remains japa-mala-only but asked to keep current sample categories visible for now. |
| 2026-12-04 | Allow onsite reviews only from verified customers with a paid, fulfilled order; hold submissions for administrator approval. Omit Google ratings and label explicitly marked test reviews with a `TEST` pill. | The user requested onsite product reviews, asked to hold Google ratings, and chose verified-order reviews with moderation. |
| 2026-12-04 | Add social footer placeholders using `#` until exact profile URLs are provided; do not publish unconfirmed business claims or story content. | The user asked to add social links but did not yet provide URLs or approve claims/media. |
| 2026-12-04 | Use `/product/{sku}` as the canonical product URL and permanently redirect prior slug routes; keep SKU links in cart, search, recommendations, order history, and sitemap. | SKUs are unique, already persisted, and requested as the customer-facing product route; redirects preserve existing bookmarks and historical order links. |
| 2026-12-04 | Hide the TEST badge from admin review cards while retaining the admin test-data toggle and public test-review label. | The user requested removal of the admin review pill; test labeling remains available where it distinguishes public demo/test reviews. |
| 2026-12-04 | Derive admin notification badges and inbox entries from pending order/review statuses instead of storing read/unread notification events. | The user asked for the most efficient approach; existing records already define the work needing attention, so this avoids a new model, migration, and separate read-state lifecycle. |
| 2026-12-04 | Store checkout and aftercare controls in a generic JSON key/value settings table; keep COD disabled by default, require an administrator to confirm collected cash before fulfilment, and retain the existing configurable return-window setting. | The user requested an enable/disable COD switch and approved keeping the existing return-window control alongside it. COD order availability is revalidated by the server, not trusted from the checkout UI. |
| 2026-12-04 | Keep online-payment orders retryable only until their inventory reservation expires; then cancel the unpaid order and release reserved stock. Hide unpaid orders from fulfilment operations. | The user chose a retry window bounded by the reservation hold, while requiring that unpaid online orders not be treated as fulfilment-ready. |
| 2026-12-04 | Use a configurable 7-day default return-request window measured from the recorded fulfilment timestamp; require a reason and allow optional customer details/questions. | The user selected a 7-day window and asked for customers to provide extra context. Cancellation/return decisions, refunds, and return logistics remain manual admin/provider actions. |
| 2026-12-05 | Make homepage banners image-only and admin-managed; show a clearly labeled local demo for the image-and-copy feature until managers supply approved content, and allow admins to hide it. | The user requested an image-customizable carousel and a visible reference-style homepage section; a labeled demo avoids inventing business facts while keeping the section visible for review. |
| 2026-12-05 | Place the homepage image-and-copy feature after the product collections, then show the editorial value band immediately above the footer. | The user requested the feature below products and the three-column catalogue/details/discovery section directly above the footer. |
| 2026-12-05 | Make homepage introduction, feature, and editorial sections static in code; keep only the image carousel dynamically managed in the admin panel. | The user requested fixed homepage feature content and retained carousel customization. Old `homepageFeature` setting data is left untouched but no longer read or editable. |
| 2026-12-06 | Add server-protected customer management, reversible account disable, admin hard-delete, and customer self-delete. Fully delete accounts without orders; when orders exist, revoke access, remove credentials/profile data, anonymize customer and service-request details, and retain order/payment history. | The user requested both disable and hard delete plus customer self-service deletion, and selected retaining orders with personal data anonymized. Confirm legal/accounting retention requirements before production. |
| 2026-12-06 | Keep product descriptions as plain stored text and render a limited safe Markdown subset with React elements, never raw HTML. | Gives catalogue managers readable formatting and an admin preview without changing the product schema or adding a Markdown dependency. |

## Proposed, not yet approved

| Topic | Current proposal | Status |
| --- | --- | --- |
| Database | PostgreSQL + Prisma approved and configured for local development; hosted provider/hosting not selected. | The local database is applied and used by catalogue/auth features; production hosting remains unselected. |
| Hosting | A managed application host and managed PostgreSQL. | Select based on budget, region, operational needs, and provider constraints. |
| Images | Managed image storage/CDN. | Provider and account not selected. |
| Authentication | Better Auth email/password and six-digit email OTP verification are approved; checkout and order APIs require a verified email. Resend is selected for transactional email. | Resend API delivery requires `RESEND_API_KEY` and a verified `RESEND_FROM_EMAIL`; local OTPs fall back to ignored `.local-mail/` during development. Production sender configuration and password recovery remain pending. |
| Payments | Optional COD/manual flow is implemented and remains disabled until an admin enables it; Razorpay remains dependent on configured credentials. | No live provider or service has been enabled; cash collection and fulfilment are manually confirmed by an administrator. |
| Shipping | Manual fulfillment initially; automate after provider and coverage are confirmed. | Provider, rates, geographic coverage, and policy not selected. |
| Product variants | Avoid in first iteration unless catalogue requires them. | Confirm whether variants are needed. |
| UI component library | Astryx core/neutral `0.7.17` is installed for the current UI; use it selectively with existing Tailwind CSS. | Re-evaluate only if a concrete accessibility or visual gap appears. |
| Backend application | Keep backend operations in the existing Next.js app using Route Handlers. | Approved for the local foundation. |
| Validation | Use Zod for server-bound registration input and environment validation. | Approved and installed. |
| Hosting | Vercel plus a managed PostgreSQL provider is the proposed deployment shape. | Provider, data region, and cost need approval. |
| Initial admin provisioning | Use an operator-run command to promote an already email-verified account. Public signup must never grant roles. | Script is implemented and has been exercised against the configured local database. |
| Product image storage | Store uploads in `public/uploads/` only for local development and disable the endpoint in production. | No persistent image provider was selected; generated uploads are ignored by git and are not production storage. |

## Open business questions

- What is the store's name, brand identity, and final product catalogue?
- Which email delivery provider should be used for verification and password recovery?
- Which payment methods and provider are required?
- Which regions can be served, and how are shipping charges and returns handled?
- Are product variants necessary?
- What budget and deployment/data-region constraints apply?
- What are the official social profile URLs, and what original story/photo content is cleared for publication?

## Change log guidance

When adding an entry, include the date, choice, status (confirmed/proposed/rejected), and a short reason. If a prior choice changes, add a new entry explaining the change; do not erase history silently.
