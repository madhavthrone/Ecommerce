# Product Requirements Document

## 1. Product summary

Build an original, mobile-first e-commerce website using React through the existing Next.js application. The catalogue is dedicated to japa malas. Use the approved store name Tulsimalas. The storefront should be premium, modern, and restrained, not a copy of the reference site's branding, writing, layout, or assets. Customers should be able to discover products, review product details, add items to a cart, and eventually place or track orders. A small admin team should manage the catalogue, stock, orders, and review moderation. The initial sizing goal is approximately 1,000 visitors per day; this is a planning target, not a measured traffic profile or a performance guarantee.

The shopping experience may take inspiration from vrajwasi.in, but must not copy its branding, source, text, images, or distinctive page design.

## 2. Users

- **Shopper:** browses categories and products, uses search, manages a cart, and places an order.
- **Guest shopper:** may browse products and categories; an account is required before purchase.
- **Administrator:** manages products, categories, inventory, and orders through a protected admin area.

Customer accounts are required for purchase and email/password is the selected sign-in method. The number of administrators remains to be confirmed.

## 3. Product principles

- Make shopping clear and trustworthy, particularly on mobile.
- Keep catalogue organization simple: each product belongs to one category; there are no subcategories.
- Build one complete customer journey before adding optional growth features.
- Start with a maintainable single application; avoid distributed systems and infrastructure not justified by measured demand.
- Treat payment, inventory, customer data, and admin authorization as security-sensitive.
- Clearly distinguish sample/demo behavior from production behavior.

## 4. MVP scope

### Storefront

- Responsive homepage with store identity, navigation, search, category links, promotional area, featured products, and useful footer links.
- An editorial japa-mala feature uses an existing product image that appears whole before resolving into softly offset shards with ivory cracks and a warm-gold moving highlight; the effect is subtle, responsive, and static for reduced-motion users.
- Category listing pages with product count, sorting, availability/price filters, and pagination or load-more behavior.
- Homepage category collections that display all active products in horizontally scrollable product carousels, with compact links to each category.
- Product details use `/product/{permalink}` URLs while SKU remains a separate unique product identifier. Product records include short and long descriptions, weight, dimensions, country of origin, HSN, SEO title/snippet, and an administrator-selected GST rate of 0%, 3%, 5%, or 18%. Prices are GST-inclusive; show the GST breakdown only to admins and in the post-order bill, not checkout. Product details also include images, price, optional compare-at price, stock status, quantity selection, wishlist/share controls, thumbnail and pointer zoom, Add to bag, and Buy now; shared static shipping and returns/replacement information appears consistently on every product. Legacy SKU and slug URLs resolve to the current permalink.
- Product reviews are submitted only by verified customers with a paid, fulfilled order containing the product and require administrator approval before public display. Approved test records display a `TEST` pill. Do not display Google ratings or third-party review content.
- The review form uses a keyboard-accessible five-star rating control instead of a dropdown.
- Social profile destinations are placeholders (`#`) until the user supplies exact URLs. Do not present them as active profiles.
- Do not publish story/photo posts or business claims until original approved content and permissions are supplied.
- Search by product name, description, category, and optional administrator-managed product tags, with useful empty and error states. Tags are entered as comma-separated keywords, displayed as pills in admin, and included in product SEO metadata.
- Live product suggestions while typing, with keyboard-accessible results.
- Price/availability filters and sort controls; quick product preview without leaving the listing.
- Mobile-first price/in-stock filter chips, an active-filter count, clear action, and URL facets that restore on browser navigation.
- Product cards crossfade to a second gallery image on desktop hover, with reduced-motion support and manual gallery controls retained.
- Account-backed wishlist with guest-local saves merged after sign-in, recently viewed products, and relevant product recommendations.
- Product-gallery swipe on mobile, tap-to-zoom, and useful complementary product discovery without implying an unapproved bundle discount.
- A compact mini-cart and mobile sticky add-to-bag action.
- A sample-policy free-delivery progress indicator in the bag and mini-cart; final shipping is calculated by the server at checkout.
- Up to three saved delivery addresses for signed-in shoppers.
- Product-card quantity controls for products already in the cart, alongside the add-to-bag action.
- Subtle motion for page/section entry, cart feedback, loading, and empty/error states, with reduced-motion support.
- Cart that survives refresh, supports quantity changes and removal, and displays an accurate order summary.
- Cart presentation uses a responsive item list and thermal-receipt summary, with an accessible mobile summary sheet, truthful checkout-calculated delivery details, and motion that respects reduced-motion preferences without delaying cart state updates.
- Customer email/password account creation, sign-in, sign-out, and profile session display. An account is required before purchase, and unverified users cannot access checkout or order APIs. Email verification uses a six-digit OTP; local development captures codes in a private, ignored folder unless Hostinger SMTP credentials are configured. Production delivery and password recovery require a verified sender and configured Hostinger SMTP.
- Customers can request deletion of their own accounts. Accounts with order history are anonymized while order/financial records remain; customers are signed out and cannot access those records afterward.
- Checkout that collects customer contact and delivery details, validates them, summarizes the order, and provides a confirmation state. Purchase remains account- and verified-email-gated.
- Calm checkout stages: Details, Delivery address, Payment, and Review, with a Bag link, browser-history navigation, retained form values, focus management, blur validation, and server-quoted totals. The delivery stage shows only the existing shipping calculation; it does not offer unconfigured carrier methods.
- Admin-managed percentage coupons with a minimum merchandise subtotal. Eligible active offers appear in checkout with progress toward each threshold; shoppers select an unlocked offer manually, and the server validates and calculates the discount for quotes and orders.
- Checkout uses a secure minimal header, policy-only footer, thermal order-summary receipt, mobile summary accordion and sticky total/action, existing hosted Razorpay or configured COD choices, and an order-reference confirmation receipt. Keep payment fields hosted by the provider and do not persist sensitive payment data.
- Owner-scoped order status/lookup with the existing Placed/Processing/Fulfilled bead timeline, retryable pending online payment where permitted, and no implication of carrier tracking before a shipping integration exists.
- Customer account order history and owner-scoped order status detail; do not imply carrier tracking before a shipping integration exists.
- Appropriate page metadata and not-found states.

### Admin

- Protected admin access with server-side authorization.
- Product creation/editing, publish/archive controls, category assignment, and stock management.
- Consistent admin-list pagination with result ranges, numbered page navigation, and selectable page sizes.
- Category creation/editing and activation controls.
- Order search/list/detail and controlled status updates.
- Search customer accounts, resend verification codes, disable/restore sign-in, and remove customer accounts from a server-authorized admin page.
- Hard-delete customer accounts with no order history. If orders exist, remove account credentials/profile data and anonymize customer details while retaining order and financial records.
- Basic operational overview such as pending orders and low-stock products, if useful for the selected data model.
- Pending-order and pending-review badges, plus an admin-only notification dropdown and inbox page that link to work needing attention.
- Admin identities are provisioned through a controlled process; public registration cannot create or promote administrators.

### Reliability and accessibility

- Server-side validation of checkout and admin inputs.
- Server-authoritative prices, discounts, stock availability, and order totals once a backend exists.
- Accessible names, labels, focus behavior, keyboard operation, and readable contrast.
- Loading, empty, success, and error states for important flows.
- Responsive layouts at narrow mobile, tablet, and desktop sizes.
- Mobile-first layout: small-screen base styles come first; larger viewport enhancements use responsive breakpoints.
- Placeholder product illustrations are acceptable during the frontend prototype and must not be presented as final product photography.
- Pincode serviceability, delivery estimates, and back-in-stock notifications require approved shipping rules/provider and email delivery/consent policy respectively; do not imply these are active before configuration.

## 5. Explicitly not in the first storefront milestone

- Live payment processing, refunds, and production payment webhooks.
- Automated carrier booking, shipping labels, or live shipping-rate integrations.
- Product subcategories.
- Multi-vendor or marketplace behavior.
- Microservices, Kubernetes, Redis, or a complex event system.
- Loyalty programs, advanced personalization, and complex promotion engines.
- Google ratings and third-party reviews.
- Unverified testimonials or photo/story posts.
- Guest browsing without an account; checkout/purchase requires a signed-in customer.
- Production email delivery and password recovery until Hostinger SMTP is configured and delivery is verified.

These may be added later after requirements, provider choices, and operational needs are confirmed.

## 6. User stories and acceptance criteria

### Browse and discover

- As a shopper, I can see the available main categories and browse one category at a time.
- As a shopper, I can search by product name and see matching products or a helpful no-results state.
- As a shopper, I can sort and filter products without any subcategory controls.
- Acceptance: every product shown belongs to exactly one category; inactive products/categories are not exposed in the public catalogue.

### Evaluate and select a product

- As a shopper, I can view a product's images, description, price, and availability.
- As a shopper, I can choose a valid quantity and add an available product to my cart.
- Acceptance: unavailable products cannot be ordered; quantity is constrained by validated availability.

### Submit and moderate product reviews

- As a verified customer with a paid, fulfilled order containing a product, I can submit one rating and review for it.
- Acceptance: the server derives order ownership and eligibility; client-supplied purchase or verification claims are ignored.
- Acceptance: new reviews remain private until an administrator approves them; rejected reviews can be revised and resubmitted.
- Acceptance: only approved onsite reviews are public, and test records carry a visible `TEST` pill. No Google rating or fabricated review count is shown.

### Cart and checkout

- As a shopper, I can revisit my cart after a refresh, adjust quantities, remove items, and see an updated summary.
- As a shopper, I can enter contact and delivery information and review the order before submitting.
- Acceptance: totals are correct; production order totals are recalculated from trusted server data; invalid input is clearly explained; successful order creation yields an order reference/confirmation.

### Admin operations

- As an administrator, I can manage products, categories, stock, and order status.
- As an administrator, I can find customer accounts, send an email verification code, disable or restore sign-in, and delete an account.
- Acceptance: non-admin requests are rejected by server-side authorization, including direct requests to mutation endpoints.
- Acceptance: public registration cannot assign privileged roles; initial bootstrap and later admin invitations are restricted and auditable.
- Acceptance: disabling revokes existing sessions and prevents new sessions; customer deletion removes login access and profile data, while order history is retained with identifying details anonymized.

### Account privacy

- As a customer, I can permanently delete my account from my profile and confirm the irreversible action.
- Acceptance: the server revokes sessions and removes credentials, addresses, wishlist items, reviews, and verification codes; when orders exist, their contact/address snapshots and free-text service-request details are anonymized while order/payment totals and statuses remain.

## 7. Business decisions requiring confirmation

Do not silently invent the following:

- Final store name, logo, contact details, and brand voice.
- Product catalogue, factual descriptions, prices, MRP, inventory, and image rights.
- Email delivery provider and verification/password-recovery behavior.
- Payment methods: COD, online payment provider, or both.
- Shipping method, geographic coverage, delivery charges, free-shipping threshold, and returns/refund policy.
- Whether variants (such as color or size) are needed; keep the first implementation simple unless confirmed.
- Coupon rules, privacy policy, and terms.
- Verify legal and accounting retention requirements for anonymized order records before production.
- Hosting/database/provider choices and spending limits.
- Later admin invitation process.

## 8. Success measures

Measure after implementation rather than asserting results in advance:

- Shopper can complete browse → product → cart → checkout → confirmation on mobile and desktop.
- No subcategory behavior exists in UI or data model.
- Critical customer and admin journeys pass targeted tests.
- Production build and lint checks pass.
- Performance is evaluated with representative assets and traffic; daily visitors alone do not define peak concurrency.
- No live integration is described as functional until tested against provider sandbox and verified end-to-end.
