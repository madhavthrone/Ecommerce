# W4 Better Auth/MySQL Checklist

## Implementation

- [x] Replace Neon Managed Auth with self-hosted Better Auth.
- [x] Use the Prisma/MySQL Better Auth adapter.
- [x] Configure email/password sign-up and sign-in.
- [x] Configure six-digit email OTP verification.
- [x] Configure password reset delivery and one-hour reset-token expiry.
- [x] Revoke sessions during password reset.
- [x] Reject disabled/deleted accounts during session creation.
- [x] Pass request headers/cookies into server-side session reads.
- [x] Preserve server-side role and verified-email authorization checks.
- [x] Add forgot-password and reset-password routes.
- [x] Keep public signup customer-only by the application `User.role` default and server mapping.

## Validation

- [ ] Live sign-up/sign-in/sign-out/session refresh. Blocked by staging/MySQL.
- [ ] Synthetic OTP send/verify/resend/expiry. Blocked by staging/Synthetic email.
- [ ] Synthetic password-reset request/reset/revocation. Blocked by staging/Synthetic email.
- [ ] Disabled/deleted session rejection. Blocked by staging/MySQL.
- [ ] Admin role and verified-email enforcement. Blocked by staging/MySQL.

These validation items require W8 staging and synthetic fixtures.
