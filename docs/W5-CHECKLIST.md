# W5 Hostinger Storage Checklist

## Implementation

- [x] Replace Neon S3 storage with Hostinger/persistent filesystem storage.
- [x] Preserve Cloudinary compatibility.
- [x] Preserve `/api/uploads/{uuid}.{ext}` compatibility.
- [x] Preserve MIME, size, UUID-key, public-reference, and draft authorization behavior.
- [x] Require `HOSTINGER_UPLOAD_DIR` in production.
- [x] Use the existing local `public/uploads` directory in development.

## Validation

- [ ] Valid JPEG/PNG/WebP upload in staging. Blocked by W7 staging.
- [ ] Invalid/truncated MIME and oversized-file rejection. Blocked by W8 staging.
- [ ] Traversal and invalid-key rejection. Blocked by W8 staging.
- [ ] Public published-image read. Blocked by W7/W8 staging.
- [ ] Admin-only draft/unreferenced-image read. Blocked by W7/W8 staging.
- [ ] Upload persistence across process restart/deploy. Blocked by W7 staging.

These validation items require W7 staging/backup infrastructure and W8 fixtures.
