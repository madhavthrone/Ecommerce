# W7 Hostinger Operations Checklist

## Implementation

- [x] Separate MySQL backup script.
- [x] Separate MySQL restore script with exact target confirmation.
- [ ] Hostinger Node/MySQL runtime deployment configuration is verified.
- [ ] Persistent upload directory and backup behavior are verified.
- [ ] SMTP sender and password-reset delivery are configured.
- [ ] Health, logs, restart, rollback, and alert behavior are documented.

## Verification

- [ ] Isolated MySQL dump/restore rehearsal.
- [ ] Upload persistence across redeploy.
- [ ] Staging application restart and recovery test.
- [ ] Cutover and rollback rehearsal.
