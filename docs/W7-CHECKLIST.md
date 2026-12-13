# W7 Hostinger Operations Checklist

## Implementation

- [x] Separate MySQL backup script with no PostgreSQL dependency
- [x] Separate MySQL restore script with explicit target confirmation
- [x] Preview mode is destructive-operation safe
- [x] Staging deploy/runbook documents exact environment inputs and boundaries
- [ ] Durable upload path contract is recorded without secrets
- [x] Runbook includes health, logs, restart, rollback, and alert checks
- [x] Existing PostgreSQL backup scripts remain available until W0 archives them
- [x] Runbook identifies encryption, off-host storage, retention, RPO/RTO, and operator approval as external controls

## Verification

- [x] Backup and restore preview and credential-free runbook syntax
- [x] Restore preview reads the backup file before reporting a safe preview
- [ ] Isolated MySQL dump/restore rehearsal
- [ ] Live rehearsal is blocked: Docker, `mysql`, and `mysqldump` are unavailable on this host
- [ ] Restore reproduces counts and `/api/health`
- [ ] Restart and process-recovery smoke test
- [ ] Upload persistence across redeploy if a persistent volume is available
- [ ] Cutover and rollback runbook reviewed
- [ ] No credentials or production URLs appear in documentation/tests
