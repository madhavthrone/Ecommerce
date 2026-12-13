# W5 Hostinger Storage Checklist

## Implementation

- [x] Replace Neon S3 reads/writes with persistent Hostinger filesystem storage.
- [x] Use Hostinger-native storage without active Cloudinary upload calls.
- [x] Preserve `/api/uploads/{uuid}.{ext}` compatibility.
- [x] Use atomic, safe writes and an approved durable root.
- [x] Reject path traversal and unexpected extensions.
- [x] Preserve MIME, size, and nosniff validation.
- [x] Preserve public referenced-image behavior and admin-only draft reads.
- [x] Preserve private/no-store cache behavior for drafts.
- [x] Preserve public immutable cache behavior for published images.

## Validation

- [ ] Upload valid JPEG/PNG/WebP in development/staging. W8/W7 staging evidence required.
- [ ] Reject invalid/truncated MIME and oversized files. W8 staging evidence required.
- [ ] Reject traversal and non-key filenames. W8 staging evidence required.
- [ ] Published image is readable publicly. W8 staging evidence required.
- [ ] Draft/unreferenced image requires admin. W8 staging evidence required.
- [ ] Upload survives process restart in staging. W7 staging evidence required.
- [ ] Existing `/api/uploads/...` behavior and any legacy Cloudinary image references are checked in staging. Re-upload legacy Cloudinary images if present.
- [ ] No Neon Object Storage calls remain in active application code. W0 package/config handoff remains.
