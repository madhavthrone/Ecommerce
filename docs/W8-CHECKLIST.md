# W8 QA and Release Checklist

## Static verification

- [x] W1 residual PostgreSQL scan test.
- [x] W1 guarded stock/payment-state test.
- [x] W2 residual PostgreSQL scan test.
- [x] W3 account/address/wishlist static migration tests.
- [x] W4 auth/session/OTP/reset static migration tests.
- [x] W5 upload/storage static migration tests.
- [x] W6 transfer/resume static safety tests.
- [x] W7 backup/restore target-safety tests.

## Runtime verification

- [ ] Fresh empty MySQL migration.
- [ ] MySQL integration/concurrency suite.
- [ ] Real browser responsive and keyboard smoke suite.
- [ ] Razorpay sandbox and webhook replay tests.
- [ ] Backup/restore drill.
- [ ] Reconciliation and image checksum report.
- [ ] Cutover/rollback rehearsal.
