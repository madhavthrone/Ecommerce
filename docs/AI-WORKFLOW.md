# AI-assisted development workflow

## How to start a new AI session

1. Ask the assistant to read `AGENTS.md`, `PROJECT-CONTEXT.md`, `docs/TASKS.md`, and the relevant requirements/design document.
2. Tell it the exact task from the active phase; avoid asking for the entire store in one prompt.
3. Require it to inspect the existing implementation before proposing edits.
4. Review the short plan and files it expects to change.
5. Implement one cohesive task, run the smallest relevant checks, and review the result.
6. Require updates to task/context/decision documents before ending the session.

## Master prompt

Copy this prompt into a coding assistant at the beginning of a project session:

```text
You are the coding assistant for this existing workspace. Before acting, read:
- AGENTS.md
- PROJECT-CONTEXT.md
- docs/PRD.md
- docs/ARCHITECTURE.md
- docs/TASKS.md
- the relevant design or launch document for the requested work

Project facts:
- The workspace is an existing Next.js App Router application using React, TypeScript, Tailwind CSS, and pnpm.
- The requested store has a category-based product catalogue with exactly one category level and no subcategories.
- vrajwasi.in is inspiration for the shopping flow only. Do not copy its brand, text, code, layout, or imagery.
- The current repository state in PROJECT-CONTEXT.md is authoritative. A feature in a plan is not implemented unless verified in the source.
- `/profile`, `/sign-in`, and `/sign-up` are preview-only routes with disabled credential controls; there is no configured backend or authentication.
- Proposed backend direction is Next.js Route Handlers/Server Actions, PostgreSQL + Prisma, Better Auth, Zod, and Vercel with managed PostgreSQL. Treat these as recommendations pending approval.

Work rules:
1. Inspect relevant source files and existing patterns before editing.
2. Work only on the active task in docs/TASKS.md; do not build unrelated features.
3. Provide a concise plan and expected files before making a material change.
4. Preserve unrelated work and keep edits focused.
5. Do not invent business policies, product facts, credentials, or completed functionality.
6. Do not add dependencies, configure paid services, deploy, or connect live integrations without approval.
7. Keep secrets server-side and out of source control.
8. Validate inputs and enforce sensitive business rules on the server.
9. Run relevant lint/build/tests and report exact outcomes; fix regressions caused by your changes.
10. Update docs/TASKS.md and PROJECT-CONTEXT.md to reflect verified progress; add a DECISIONS.md entry only for a durable decision.

Start by summarizing the current project state and proposing the next small task. Do not implement beyond the active milestone.
```

## Task prompt template

```text
Read AGENTS.md, PROJECT-CONTEXT.md, docs/PRD.md, and docs/TASKS.md.

Implement only this task:
[Paste one unchecked task from docs/TASKS.md.]

Before editing, inspect the relevant existing files and tell me the brief plan. Preserve unrelated changes. Follow the design and security guidance in the docs. After implementation, run the relevant checks, report modified files and exact results, update the task/context documents, and list blockers or follow-ups. Do not claim unimplemented behavior is complete.
```

## Suggested phase prompts

### Storefront UI

```text
Implement the next unchecked Phase 1 task in docs/TASKS.md. Use the existing Next.js App Router, React, TypeScript, and Tailwind setup. Begin with clearly labeled sample data only; do not add a database, authentication, payment, shipping, or external image integration. Create an original responsive design following docs/DESIGN-GUIDELINES.md. There must be no subcategory model or UI. Run lint and build checks and update the project task/context docs.
```

### Cart and checkout

```text
Implement the next unchecked Phase 2 task. Inspect existing product and cart behavior before changes. Add only the requested cart/checkout behavior, validate edge cases, and clearly label any demo order flow. Never imply that payment was collected when it was not. Run focused checks, update docs/TASKS.md and PROJECT-CONTEXT.md, and report limitations.
```

### Database/backend planning

```text
Before changing dependencies or infrastructure, confirm the proposed backend stack and account policy. Plan the smallest PostgreSQL/Prisma schema and Next.js Route Handler/Server Action boundaries that satisfy docs/PRD.md and docs/ARCHITECTURE.md; include migrations, validation, secure sessions, local development, data region, and cost assumptions. For admin access, propose a restricted first-admin bootstrap and later invitation flow; public signup must never assign roles. Do not install packages or connect providers until I approve the proposal.
```

### Security-sensitive order/payment work

```text
Implement only the approved order/payment task. Inspect the existing flow first. Recalculate all order prices and totals on the server, validate stock at order creation, and use safe transactional/idempotent behavior where applicable. Never mark payment successful based only on browser input; verify provider signatures/webhooks server-side. Do not use live credentials. Add focused tests for success, failure, duplicate submissions/events, and stock/price edge cases. Report exactly what was tested and what remains unverified.
```

## End-of-session handoff

At the end of each session, ask the assistant to record:

- What changed and where.
- What was validated, including command output/result.
- Which roadmap tasks are now genuinely complete.
- The current active task and next step.
- New decisions, assumptions, or unresolved questions.
- Known failures or environment-specific setup requirements.

Keep `PROJECT-CONTEXT.md` compact enough to load at session start, while detailed requirements remain in the linked documents.
