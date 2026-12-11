# Japa Mala Storefront

An original, mobile-first e-commerce storefront inspired by the category-led shopping flow of vrajwasi.in. The reference is for product-discovery ideas only; branding, copy, layout, and imagery are original.

## Current project

The Next.js App Router application includes a responsive storefront, PostgreSQL/Prisma-backed catalogue and orders, Neon Managed Better Auth accounts, and a small server-authorized admin area. The store's intended product focus is japa malas, but all currently active sample categories and products are temporarily shown while the demo catalogue is being cleaned up. Demo products are documented as sample data but do not show a `TEST` badge on product cards; no catalogue records were deleted for this temporary display.

Onsite product reviews require a verified account with a paid, fulfilled order containing the product. Reviews remain private until approved by an administrator. The local review migration is applied. Social footer links are `#` placeholders until official URLs are provided; no unapproved business claims or story/photo content are published.

Product details, prices, imagery, shipping values, and stock remain illustrative. Production email, persistent image hosting, payment credentials, shipping integration, and deployment are not configured. Do not treat the prototype as production-ready.

## Start the existing app

Use Node.js compatible with the installed Next.js version and pnpm:

```powershell
pnpm install
pnpm dev
```

Open <http://localhost:3000>. Available checks:

```powershell
pnpm lint
pnpm test
pnpm build
```

## Project memory and requirements

Read [AGENTS.md](./AGENTS.md) before making changes. For persistent context when switching AI tools, start with [PROJECT-CONTEXT.md](./PROJECT-CONTEXT.md), then consult the detailed references:

- [Product requirements](./docs/PRD.md)
- [Architecture](./docs/ARCHITECTURE.md)
- [Active tasks and roadmap](./docs/TASKS.md)
- [Architecture and product decisions](./docs/DECISIONS.md)
- [AI prompting workflow](./docs/AI-WORKFLOW.md)
- [Design and styling rules](./docs/DESIGN-GUIDELINES.md)
- [Pre-launch checklist](./docs/LAUNCH-CHECKLIST.md)

Keep the context and task files current as work is completed. Do not mark planned features as implemented until verified in the workspace.
