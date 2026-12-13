# W7 Hostinger Operations Checklist

## Implementation

- [x] Separate MySQL backup script.
- [x] Separate MySQL restore script with exact target confirmation.
- [ ] Hostinger Node/MySQL runtime deployment configuration is verified. User configuration.
- [ ] Persistent upload directory and backup behavior are verified. User configuration.
- [ ] SMTP sender and password-reset delivery are configured. User configuration.
- [x] Health endpoints and backup/restore operations are implemented.

## Verification

- [ ] Isolated MySQL dump/restore rehearsal.
- [ ] Upload persistence across redeploy.
- [ ] Staging application restart and recovery test.
- [ ] Cutover and rollback rehearsal.
