# Ongoing migration coordination

## Hostinger-native email and image storage

- **Branch:** `w4-hostinger-email-delivery`
- **Implemented here:** Replaced active Resend OTP/password-reset delivery with Hostinger SMTP via Nodemailer; removed Cloudinary upload code, URL validation, and Next.js image/CSP allowances. Admin uploads now require the Hostinger-compatible persistent filesystem in production. Local development email capture remains available when SMTP credentials are absent.
- **Parallel change preserved:** The production Tailwind PostCSS change also updates `next.config.ts`, `package.json`, and adds `postcss.config.mjs`; it is documented below and was not reverted.
- **Validation:** `pnpm test` passed 32/32; targeted ESLint passed; `pnpm lint` passed with six existing warnings; `pnpm exec next typegen`, `pnpm exec tsc --noEmit`, and `pnpm exec next build --webpack` passed. `pnpm build` was blocked by sandbox EPERM during Prisma's Windows query-engine DLL rename. No live SMTP or authenticated upload check was run.
- **Legacy media:** No database or product data was inspected or changed. Existing Cloudinary image URLs are not converted; if records use them, re-upload those images through the admin UI after deployment.
- **W0 handoff:** Update `.env.example` to remove `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, and `CLOUDINARY_*`/`CLOUDINARY_URL`; document `SMTP_USER`, `SMTP_PASSWORD`, optional `SMTP_HOST` (defaults to `smtp.hostinger.com`), optional `SMTP_PORT` (defaults to `465`), optional `SMTP_FROM` (defaults to `SMTP_USER`), and `HOSTINGER_UPLOAD_DIR`. Do not copy real values from `.env.local`.
- **Configuration remains user-owned:** Create a Hostinger mailbox and set the SMTP and persistent upload-directory values in the Hostinger app environment. See the final task handoff for panel guidance.

## Hostinger MySQL table-name compatibility

- **Observed issue:** Prisma requested `Category`, `StoreSetting`, and other PascalCase table names, while the imported Hostinger database contains lowercase table names. Credentials and connectivity are now accepted; the remaining Prisma `P2021` errors are table-name mismatches.
- **Fix on this branch:** Added Prisma `@@map` names matching the existing lowercase table names. No database rows or live schema were changed.
- **W0 handoff:** The checked-in `0_mysql_baseline` migration still creates PascalCase names for non-auth models. Keep its applied checksum intact; define a safe fresh-database migration/baseline strategy that normalizes names for new installs without attempting destructive table recreation on the imported database.
- **Validation required after deploy:** Regenerate Prisma Client and redeploy; verify catalogue, settings, and reels queries against the existing database. Do not drop or re-import existing tables.

## Production CSS compilation

- **Root cause:** Commit `46379a6` switched `pnpm build` to `next build --webpack`, while the only Tailwind compiler was the Turbopack-only loader. Webpack therefore emitted CSS files without generated utilities, breaking layout and responsive styles throughout the storefront.
- **Fix:** Replaced the Turbopack-only loader with the Tailwind PostCSS plugin and `postcss.config.mjs`. Local production CSS and browser checks now confirm grid, screen-reader-only, responsive visibility, and map sizing utilities are emitted and applied. Deployment must be rebuilt to update the live site.
