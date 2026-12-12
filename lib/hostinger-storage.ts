import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const imageKeyPattern = /^[a-f0-9-]{36}\.(jpg|png|webp)$/i;

function getUploadDirectory() {
  return (
    process.env.HOSTINGER_UPLOAD_DIR?.trim() ||
    path.join(process.cwd(), "public", "uploads")
  );
}

export function hasPersistentStorageConfiguration() {
  return Boolean(getUploadDirectory());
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
