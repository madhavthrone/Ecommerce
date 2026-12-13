import "server-only";

import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";

export function getHostingerUploadRoot() {
  const configured = process.env.HOSTINGER_UPLOAD_ROOT?.trim();
  if (configured) return path.resolve(configured);
  if (process.env.NODE_ENV === "production") {
    throw new Error("HOSTINGER_UPLOAD_ROOT is required in production.");
  }
  return path.join(process.cwd(), "public", "uploads");
}

export function hasHostingerStorageConfiguration() {
  if (process.env.NODE_ENV !== "production") return true;
  return Boolean(process.env.HOSTINGER_UPLOAD_ROOT?.trim());
}

export async function putUpload({
  key,
  body,
  contentType,
}: {
  key: string;
  body: Uint8Array;
  contentType: string;
}) {
  const root = getHostingerUploadRoot();
  await mkdir(root, { recursive: true, mode: 0o700 });

  const target = path.join(/*turbopackIgnore: true*/ root, key);
  if (path.dirname(target) !== root) {
    throw new Error("Invalid upload key.");
  }

  const temporary = path.join(root, `.${key}.${randomUUID()}.tmp`);
  await writeFile(temporary, body, { flag: "wx", mode: 0o600 });
  try {
    await rename(temporary, target);
  } catch (error) {
    await rm(temporary, { force: true }).catch(() => undefined);
    throw error;
  }

  void contentType;
  return `/api/uploads/${encodeURIComponent(key)}`;
}

export async function getUpload(key: string) {
  const root = getHostingerUploadRoot();
  const target = path.join(/*turbopackIgnore: true*/ root, key);
  if (path.dirname(target) !== root) {
    throw new Error("Invalid upload key.");
  }

  const bytes = await readFile(/*turbopackIgnore: true*/ target);
  const extension = path.extname(key).toLowerCase();
  const contentType =
    extension === ".jpg" || extension === ".jpeg"
      ? "image/jpeg"
      : extension === ".png"
        ? "image/png"
        : extension === ".webp"
          ? "image/webp"
          : "application/octet-stream";

  return {
    Body: {
      transformToWebStream: () =>
        new ReadableStream({
          start(controller) {
            controller.enqueue(new Uint8Array(bytes));
            controller.close();
          },
        }),
    },
    ContentType: contentType,
    ContentLength: bytes.byteLength,
  };
}
