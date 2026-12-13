# W6 PostgreSQL-to-MySQL Migration Checklist

## Safe implementation

- [x] Isolated script under `scripts/migrate-postgres-to-mysql/**`.
- [x] Dry-run mode does not read or change databases.
- [x] Apply requires source and target URLs.
- [x] Apply requires exact target database name.
- [ ] Full resumable batch export/import is implemented.
- [ ] Tags and JSON settings use the frozen W0 transformation.
- [ ] Image manifest and checksum reconciliation are implemented.
- [ ] Source/target row and aggregate reconciliation is complete.

## Verification

- [x] Dry-run command can run without credentials.
- [ ] Disposable PostgreSQL/MySQL export/import test.
- [ ] Resumed import produces no duplicate rows.
- [ ] Historical order and payment snapshots match exactly.
