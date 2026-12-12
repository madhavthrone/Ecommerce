# Migration Contract v1

Status: CODE CONTRACT FROZEN; infrastructure deployment gates remain outstanding.

## Frozen code choices

- Prisma provider: MySQL.
- Product tags: MySQL JSON array; normalized by application validation and read helpers.
- Authentication: Better Auth with the Prisma/MySQL adapter and email OTP.
- Upload storage: Hostinger-persistent filesystem via `HOSTINGER_UPLOAD_DIR`.
- Existing `/api/uploads/{key}` authorization and URL compatibility remain.
- Cloudinary remains an optional existing upload fallback.
- Neon Auth, Neon Object Storage, and AWS S3 are not active dependencies.
- No production user, product, order, payment, or image migration is assumed.

## Shared invariants

- Public registration cannot assign an admin role.
- Admin authorization and disabled/deleted account rejection remain server-side.
- Integer paise remain integer values.
- Checkout and order operations remain server-authoritative.
- Worker files and shared schema/package/deployment files remain one-owner-only.

## Remaining infrastructure gates

- Real Hostinger Node/MySQL credentials.
- Exact MySQL host, version, charset/collation, and connection limits.
- Persistent upload directory, backup, and restore access.
- SMTP sender configuration for signup, verification, and password reset.
- Staging database for integration/concurrency tests.
