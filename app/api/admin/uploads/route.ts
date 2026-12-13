import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { requireAdmin, requireSameOrigin } from "@/lib/admin-api";
import { recordAdminAudit } from "@/lib/audit-log";
import {
  hasCloudinaryConfiguration,
  uploadCloudinaryImage,
} from "@/lib/cloudinary-storage";
import {
  hasHostingerStorageConfiguration,
  putUpload,
} from "@/lib/hostinger-storage";
import { consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";

const minImageBytes = 64;
const maxImageBytes = 5 * 1024 * 1024;
const allowedExtensions = new Set([".jpg", ".jpeg", ".png", ".webp"]);

const imageFormats = [
  {
    mime: "image/jpeg",
    acceptedMimes: new Set(["image/jpeg", "image/jpg"]),
    extension: "jpg",
    matches: (bytes: Uint8Array) =>
      bytes.length >= 4 &&
      bytes[0] === 0xff &&
      bytes[1] === 0xd8 &&
      bytes[2] === 0xff,
  },
  {
    mime: "image/png",
    acceptedMimes: new Set(["image/png"]),
    extension: "png",
    matches: (bytes: Uint8Array) =>
      bytes.length >= 16 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a,
  },
  {
    mime: "image/webp",
    acceptedMimes: new Set(["image/webp"]),
    extension: "webp",
    matches: (bytes: Uint8Array) =>
      bytes.length >= 16 &&
      String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
      String.fromCharCode(...bytes.slice(8, 12)) === "WEBP" &&
      String.fromCharCode(...bytes.slice(12, 15)) === "VP8",
  },
] as const;

export async function POST(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  const admin = await requireAdmin(request.headers);
  if (admin instanceof Response) return admin;

  const rate = consumeRateLimit(`admin-upload:${admin.userId}`, 20, 60_000);
  if (!rate.allowed) {
    return rateLimitResponse(
      rate.retryAfterSeconds,
      "Upload limit reached. Try again in a minute.",
    );
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > maxImageBytes + 64 * 1024) {
    return NextResponse.json(
      { message: "Image must be 5 MB or smaller." },
      { status: 413 },
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ message: "Invalid upload request." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ message: "Choose an image to upload." }, { status: 400 });
  }

  if (file.size < minImageBytes) {
    return NextResponse.json(
      { message: "The selected file is too small to be a valid image." },
      { status: 400 },
    );
  }

  if (file.size > maxImageBytes) {
    return NextResponse.json(
      { message: "Image must be 5 MB or smaller." },
      { status: 413 },
    );
  }

  const originalExt = path.extname(file.name).toLowerCase();
  if (originalExt && !allowedExtensions.has(originalExt)) {
    return NextResponse.json(
      { message: "Only .jpg, .jpeg, .png, and .webp image files are allowed." },
      { status: 415 },
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const format = imageFormats.find((candidate) => candidate.matches(bytes));
  if (!format) {
    return NextResponse.json(
      { message: "Upload a valid JPEG, PNG, or WebP image." },
      { status: 415 },
    );
  }

  if (
    file.type &&
    file.type !== "application/octet-stream" &&
    !format.acceptedMimes.has(file.type.toLowerCase())
  ) {
    return NextResponse.json(
      { message: "File type does not match the image contents." },
      { status: 415 },
    );
  }

  const fileName = `${randomUUID()}.${format.extension}`;
  let url: string;
  if (hasCloudinaryConfiguration()) {
    try {
      const uploaded = await uploadCloudinaryImage({
        bytes,
        fileName,
        contentType: format.mime,
      });
      url = uploaded.url;
    } catch {
      return NextResponse.json(
        { message: "Image storage is unavailable. Try again shortly." },
        { status: 503 },
      );
    }
  } else if (hasHostingerStorageConfiguration()) {
    try {
      url = await putUpload({
        key: fileName,
        body: bytes,
        contentType: format.mime,
      });
    } catch {
      return NextResponse.json(
        { message: "Image storage is unavailable. Try again shortly." },
        { status: 503 },
      );
    }
  } else if (process.env.NODE_ENV !== "production") {
    const uploadDirectory = path.join(process.cwd(), "public", "uploads");
    await mkdir(uploadDirectory, { recursive: true });
    await writeFile(path.join(uploadDirectory, fileName), bytes, { flag: "wx" });
    url = `/uploads/${fileName}`;
  } else {
    return NextResponse.json(
      { message: "Cloudinary or Hostinger image storage is not configured." },
      { status: 503 },
    );
  }

  recordAdminAudit({
    adminUserId: admin.userId,
    action: "upload_image",
    resourceType: "upload",
    resourceId: fileName,
    metadata: { mimeType: format.mime, bytes: file.size },
  });

  return NextResponse.json(
    { url, mimeType: format.mime },
    { status: 201 },
  );
}
