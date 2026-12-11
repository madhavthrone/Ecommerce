import { createHash } from "node:crypto";

export type CloudinaryConfig = {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
};

export function getCloudinaryConfig(): CloudinaryConfig | null {
  let cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  let apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  let apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

  if (!cloudName || !apiKey || !apiSecret) {
    const url = process.env.CLOUDINARY_URL?.trim();
    if (url?.startsWith("cloudinary://")) {
      try {
        const parsed = new URL(url);
        cloudName = parsed.hostname;
        apiKey = decodeURIComponent(parsed.username);
        apiSecret = decodeURIComponent(parsed.password);
      } catch {
        return null;
      }
    }
  }

  if (!cloudName || !apiKey || !apiSecret) return null;
  return { cloudName, apiKey, apiSecret };
}

export function hasCloudinaryConfiguration() {
  return getCloudinaryConfig() !== null;
}

export async function uploadCloudinaryImage({
  bytes,
  fileName,
  contentType,
}: {
  bytes: Uint8Array;
  fileName: string;
  contentType: string;
}) {
  const config = getCloudinaryConfig();
  if (!config) throw new Error("Cloudinary is not configured.");

  const timestamp = Math.floor(Date.now() / 1000);
  const publicId = `ecommerce/${fileName.replace(/\.[^.]+$/, "")}`;
  const folder = "ecommerce";
  const signature = createHash("sha1")
    .update(`folder=${folder}&public_id=${publicId}&timestamp=${timestamp}${config.apiSecret}`)
    .digest("hex");

  const buffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer;

  const formData = new FormData();
  formData.set("file", new Blob([buffer], { type: contentType }), fileName);
  formData.set("api_key", config.apiKey);
  formData.set("timestamp", String(timestamp));
  formData.set("folder", folder);
  formData.set("public_id", publicId);
  formData.set("signature", signature);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudName)}/image/upload`,
    { method: "POST", body: formData },
  );

  if (!response.ok) {
    throw new Error("Cloudinary upload failed.");
  }

  const result = (await response.json()) as {
    secure_url?: string;
    public_id?: string;
  };
  if (!result.secure_url || !result.public_id) {
    throw new Error("Cloudinary did not return an image URL.");
  }

  return {
    url: result.secure_url,
    publicId: result.public_id,
  };
}
