import {
  extractErrorMessage,
  extractFieldErrors,
  fetchWithRetry,
} from "@/lib/fetch-client";

const ALLOWED_EXTENSIONS = /\.(jpe?g|png|webp)$/i;
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function getAdminApiError(
  response: Response,
  fallback: string,
) {
  const data: unknown = await response.json().catch(() => null);
  return extractErrorMessage(data, fallback);
}

export async function getAdminApiErrorDetails(
  response: Response,
  fallback: string,
) {
  const data: unknown = await response.json().catch(() => null);
  return {
    message: extractErrorMessage(data, fallback),
    fieldErrors: extractFieldErrors(data),
  };
}

export async function uploadAdminImage(file: File) {
  const formData = new FormData();
  formData.set("file", file);
  const response = await fetchWithRetry(
    "/api/admin/uploads",
    {
      method: "POST",
      body: formData,
    },
    {
      retries: 2,
      timeoutMs: 25_000,
      baseDelayMs: 500,
      retryOnStatuses: [408, 429, 502, 503, 504],
    },
  );
  if (!response.ok) {
    throw new Error(
      await getAdminApiError(response, `Could not upload ${file.name}.`),
    );
  }
  return (await response.json()) as { url: string };
}

export function validateImageFiles(files: File[], maxFiles: number) {
  if (files.length > maxFiles) {
    return `Choose no more than ${maxFiles} image${maxFiles === 1 ? "" : "s"}.`;
  }
  const invalidFile = files.find(
    (file) =>
      file.size < 64 ||
      file.size > 5 * 1024 * 1024 ||
      !ALLOWED_MIME_TYPES.has(file.type) ||
      !ALLOWED_EXTENSIONS.test(file.name),
  );
  if (invalidFile) {
    return `${invalidFile.name} must be a valid JPEG, PNG, or WebP image (up to 5 MB).`;
  }
  return "";
}
