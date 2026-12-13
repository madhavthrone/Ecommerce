export function isSameOriginRequest(
  requestUrl: string,
  origin: string | null,
  configuredSiteOrigin: string,
): boolean {
  if (!origin) return false;

  try {
    const originUrl = new URL(origin);
    if (originUrl.protocol !== "http:" && originUrl.protocol !== "https:") {
      return false;
    }

    return (
      originUrl.origin === new URL(requestUrl).origin ||
      originUrl.origin === new URL(configuredSiteOrigin).origin
    );
  } catch {
    return false;
  }
}
