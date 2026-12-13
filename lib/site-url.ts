const DEFAULT_SITE_ORIGIN =
  "https://tulsimalas.in";

export function getConfiguredSiteOrigin(): string | undefined {
  const configured =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    process.env.BETTER_AUTH_URL?.trim();

  if (!configured) return undefined;

  const url = new URL(configured);
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("NEXT_PUBLIC_SITE_URL must use HTTP or HTTPS.");
  }

  return url.origin;
}

export function getSiteOrigin(): string {
  return getConfiguredSiteOrigin() ?? DEFAULT_SITE_ORIGIN;
}
