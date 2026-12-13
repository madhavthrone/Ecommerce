# W8 QA and Release Checklist

## Static verification

- [x] W1 residual PostgreSQL scan test.
- [x] W1 guarded stock/payment-state test.
- [x] W2 residual PostgreSQL scan test.
- [ ] W3 account/address/wishlist integration tests.
- [ ] W4 auth/session/OTP/reset tests.
- [ ] W5 upload/storage tests.
- [ ] W6 transfer/reconciliation tests.
- [ ] W7 backup/restore tests.

## Runtime verification

- [ ] Fresh empty MySQL migration.
- [ ] MySQL integration/concurrency suite.
- [ ] Real browser responsive and keyboard smoke suite.
- [ ] Razorpay sandbox and webhook replay tests.
- [ ] Backup/restore drill.
- [ ] Reconciliation and image checksum report.
- [ ] Cutover/rollback rehearsal.
