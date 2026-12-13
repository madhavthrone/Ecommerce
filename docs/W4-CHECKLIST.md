# W4 Better Auth/MySQL Checklist

## Implementation

- [x] Replace Neon Managed Auth server proxy with self-hosted Better Auth.
- [x] Configure Better Auth Prisma/MySQL adapter through W0's frozen schema; `prisma validate` passes.
- [x] Configure email/password sign-up and sign-in.
- [x] Configure email verification OTP with expiry and delivery policy.
- [x] Configure password reset with expiring reset delivery.
- [x] Enforce public signup `role = customer`.
- [x] Reject disabled/deleted accounts and revoke/deny their sessions.
- [x] Preserve verified-email checkout gates.
- [x] Preserve role mapping and server-side admin authorization.
- [x] Replace Neon auth environment checks and remove Neon auth imports.
- [x] Add same-origin, trusted-origin, secure-cookie, and rate-limit behavior.

## Validation

- [ ] Sign-up creates only a customer. W0/W8 staging evidence required.
- [ ] Sign-in/sign-out/session refresh pass locally. W8 staging evidence required.
- [ ] Email OTP send/verify/resend/expiry pass with synthetic delivery. W8 staging evidence required.
- [ ] Password reset request/reset/revocation pass. W8 staging evidence required.
- [ ] Disabled/deleted accounts cannot create or retain sessions. W8 staging evidence required.
- [ ] Admin role and verification gates remain server-enforced. W8 staging evidence required.
- [ ] No Neon auth code/import remains in active application code. W0 package/config handoff remains.
