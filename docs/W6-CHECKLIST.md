# W6 PostgreSQL-to-MySQL Migration Checklist

## Implementation

- [x] Isolated script directory under `scripts/migrate-postgres-to-mysql/**`
- [x] Dry-run command validates URLs and tools without reading or writing private data
- [x] Export is source-read-only and writes no credentials or private values to logs
- [x] JSONL export preserves source IDs, integer paise, timestamps, and foreign keys
- [ ] Tags and JSON values use explicit frozen W0 transformations
- [x] Target apply requires exact target database confirmation
- [x] Target apply refuses production unless separately enabled by the migration coordinator
- [x] Import is batched and resumable
- [x] Reconciliation reports per-table source/target counts
- [x] Image manifest format excludes raw URLs and stores only URL SHA-256 hashes

## Verification

- [x] Help/dry-run test with synthetic environment names
- [x] Synthetic export validation and resumability reporting test
- [ ] Export/import test against disposable PostgreSQL/MySQL fixtures
- [ ] Live export/import test is blocked: Docker, `psql`, `pg_dump`, `mysql`, and `mysqldump` are unavailable on this host
- [ ] Source unchanged after export
- [ ] Resumed run produces no duplicate rows
- [ ] Per-table counts match
- [ ] Foreign-key integrity matches
- [ ] Historical order snapshots remain unchanged
- [x] Static secret/credential/Neon scan passes for W6/W7 files
