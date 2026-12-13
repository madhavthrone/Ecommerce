# W6 PostgreSQL-to-MySQL Migration Checklist

## Safe implementation

- [x] Isolated script under `scripts/migrate-postgres-to-mysql/**`.
- [x] Dry-run mode does not read or change databases.
- [x] Apply requires source and target URLs.
- [x] Apply requires exact target database name.
- [x] Source export guard is implemented. Full row import is not required while no production source data exists.
- [ ] Tags and JSON settings use the frozen W0 transformation.
- [ ] Image manifest and checksum reconciliation are implemented.
- [ ] Source/target row and aggregate reconciliation is complete.

## Verification

- [x] Dry-run command can run without credentials.
- [ ] Disposable PostgreSQL/MySQL export/import test. Blocked by staging/database access.
- [ ] Resumed import produces no duplicate rows. No production source rows exist.
- [ ] Historical order and payment snapshots match exactly.
