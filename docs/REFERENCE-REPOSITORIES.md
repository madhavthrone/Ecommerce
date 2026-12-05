# Reference repositories

These are project references for future work, not dependencies to copy wholesale. Re-check the upstream documentation when a later task depends on a specific API or repository behavior.

## Gravitas

Repository: <https://github.com/udaysharmadev/Gravitas>

Gravitas is a model-agnostic reliability workflow for coding agents. Its repository guidance emphasizes reading the target and callers before edits, keeping work inside task scope, requiring fresh validator evidence, changing strategy after a failed attempt, and stating what cannot be verified.

Use those ideas as lightweight working practices here:

- Inspect the relevant source and current project docs before editing.
- Keep each change bounded to the active task.
- Validate after the final edit, not only before it.
- If a check fails, diagnose and change the approach rather than repeating the same failed command unchanged.
- Separate implemented facts from proposals and unverified assumptions in `PROJECT-CONTEXT.md`.

This project does **not** install or run the Gravitas runtime.

## Astryx

Repository: <https://github.com/meta/astryx>

Astryx is a React design system with themeable components and component-level documentation. Its published README describes React 19+ support, a neutral theme, and Tailwind compatibility through stylesheet imports and a token bridge. Its Carousel component provides labelled carousel semantics, keyboard/scroll navigation, and no automatic rotation; this is used for the homepage's manually navigated banner.

Adopted in this workspace:

- `@astryxdesign/core` `0.7.17`
- `@astryxdesign/theme-neutral` `0.7.17`
- `@stylexjs/stylex` `0.19.2`
- Astryx `Theme`, `LinkProvider`, `Button`, `Card`, and `Carousel` where appropriate.
- The neutral theme and documented Tailwind CSS layer/import order.

The GitHub repository reported version `0.7.18` when it was inspected, but that version was not published on npm at install time. This project uses the latest matching published stable release (`0.7.17`) rather than a canary build.

Use the library APIs and docs for implementation. Do not copy upstream source, branded examples, or assets into this store. Keep the storefront's own restrained, modern visual language and mobile-first layout.

## Product/reference boundary

The supplied vrajwasi.in reference informs the type of category-led shopping flow only. It does not define this project's brand, copy, design, or product data. Use locally authored placeholder illustrations until real, approved product photography is available.
