import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const imageKeyPattern = /^[a-f0-9-]{36}\.(jpg|png|webp)$/i;

function getUploadDirectory() {
  const configured = process.env.HOSTINGER_UPLOAD_DIR?.trim();
  if (configured) return path.resolve(configured);
  if (process.env.NODE_ENV === "production") {
    throw new Error("HOSTINGER_UPLOAD_DIR is required in production.");
  }
  return path.join(process.cwd(), "public", "uploads");
}

export function hasPersistentStorageConfiguration() {
  if (process.env.HOSTINGER_UPLOAD_DIR?.trim()) return true;
  return process.env.NODE_ENV !== "production";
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
  void contentType;
  if (!imageKeyPattern.test(key)) throw new Error("Invalid upload key.");
  const directory = getUploadDirectory();
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, key), body, { flag: "wx" });
  return `/api/uploads/${encodeURIComponent(key)}`;
}

export async function getUpload(key: string) {
  if (!imageKeyPattern.test(key)) throw new Error("Invalid upload key.");
  const filePath = path.join(getUploadDirectory(), key);
  const [bytes, fileStat] = await Promise.all([readFile(filePath), stat(filePath)]);
  const extension = path.extname(key).toLowerCase();
  const contentType =
    extension === ".png"
      ? "image/png"
      : extension === ".webp"
        ? "image/webp"
        : "image/jpeg";
  return {
    Body: new Blob([bytes]).stream(),
    ContentType: contentType,
    ContentLength: fileStat.size,
  };
}
