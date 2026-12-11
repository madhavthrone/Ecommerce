# Instructions for AI coding agents

## Project purpose

Build a polished, mobile-first e-commerce storefront with category-based product discovery and straightforward shopping operations. Read [PROJECT-CONTEXT.md](./PROJECT-CONTEXT.md) for the current state and [docs/PRD.md](./docs/PRD.md) for scope.

The store is inspired by the shopping flow of vrajwasi.in, not a copy of its branding, code, text, layout, or assets. The catalogue has one category per product and **no subcategories**.

## Verified current stack

These are the technologies present in the workspace today:

- Next.js App Router `16.4.6`
- React and React DOM `19.3.0`
- TypeScript `5.x`
- Tailwind CSS `4.3.3`
- pnpm `12.25.1` as declared in `package.json`
- Astryx core and neutral theme `0.7.17`, with StyleX `0.19.2`

The package versions are sourced from `package.json`. Do not describe planned dependencies as already installed. PostgreSQL, Prisma, Better Auth, Zod, hosting, payment, shipping, and image hosting remain proposals until approved and added.

## Working rules

1. Inspect the existing implementation before editing. The repository has a responsive Next.js storefront prototype; do not assume the proposed future folder tree or backend exists.
2. Make small, focused changes that implement the active task in `docs/TASKS.md`.
3. Use React with TypeScript and the existing Next.js App Router. Preserve existing project conventions and avoid introducing a second framework.
4. Use Tailwind CSS as the primary styling system. Follow [docs/DESIGN-GUIDELINES.md](./docs/DESIGN-GUIDELINES.md).
5. Use the installed Astryx components and neutral theme where they fit; follow `docs/REFERENCE-REPOSITORIES.md` and the package's API. Keep custom storefront styling in Tailwind and local CSS.
6. Design every page mobile-first: base styles must work at narrow widths, then use `min-width` breakpoints to enhance tablet and desktop layouts. Verify no horizontal overflow on small screens.
7. Prefer server components and server-side data access by default; add client components only when interaction requires them.
8. Keep authoritative business rules, validation, pricing, stock/order/payment transitions, authorization, and provider secrets on the server. Use frontend JavaScript only for necessary UI interactions, and assume all browser-shipped code is inspectable.
9. Reuse existing components and helpers after searching for prior art. Avoid oversized components and duplicate business logic.
10. Render product and category images in 1:1 square frames, fill the frame with `object-fit: cover`, and avoid inset padding. Non-square source images may be cropped in the display; do not distort them.
11. Require at least one product image in both the admin form and server-side validation.
12. Do not add a dependency, database, external provider, paid service, or live integration without explaining the need and getting approval when it has material cost, security, or product impact.
13. Never invent business facts, policies, prices, credentials, product claims, reviews, or provider configuration. Use clearly labeled demo data and placeholder imagery until real content is provided.
14. Keep secrets out of source control and browser bundles. Use environment variables for future integrations; never create or expose real credentials.
15. For every order-related operation, do not trust browser-submitted price, discount, shipping, stock, role, or payment status. Revalidate on the server when backend functionality is implemented.
16. Preserve unrelated work. Do not overwrite or remove working features to make a task easier.
17. Update `docs/TASKS.md`, the root `PROJECT-CONTEXT.md`, `docs/ARCHITECTURE.md`, and `docs/DECISIONS.md` when relevant. Record completed work only after it exists and has been checked.
18. Report the exact checks run, their results, and any remaining limitations. Do not claim production readiness without evidence.

## Commands

Use pnpm:

```powershell
pnpm dev
pnpm lint
pnpm build
```

Run the smallest relevant check after a change, and run the production build when the change affects routing, rendering, configuration, or shared application behavior. Do not add test tooling unless a requirement or missing existing capability justifies it.

## Security and external services

- Admin authorization must be enforced on the server, not only by hiding UI.
- Public registration must never accept or assign an administrator role. Bootstrap and invitation flows must be controlled and auditable.
- Validate all untrusted input at the server boundary.
- A payment is not successful because the client reports success. Verify provider signatures and webhooks server-side before changing payment state.
- Make webhook handling and order creation idempotent where applicable.
- Do not connect live payment, shipping, database, analytics, or image services without approval and credentials supplied through a secure environment.
- Do not deploy or incur paid costs unless explicitly requested.

## End-of-task handoff

At the end of each implementation task:

1. Summarize changed files and behavior.
2. List validation commands and pass/fail results.
3. Update task statuses and project context.
4. Add a decision entry only when a lasting decision was actually made.
5. Call out blockers, assumptions, and follow-up tasks.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
