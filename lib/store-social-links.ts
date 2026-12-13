export const instagramProfileUrl = "https://vrajwasi.in";

export function resolveWhatsAppChatUrl(
  configuredUrl: string | undefined,
): string | null {
  const trimmedUrl = configuredUrl?.trim();
  if (!trimmedUrl) return null;

  try {
    const url = new URL(trimmedUrl);
    if (url.protocol !== "https:" || url.username || url.password || url.port) {
      return null;
    }

    const recipient =
      url.hostname === "wa.me"
        ? url.pathname.slice(1)
        : url.hostname === "api.whatsapp.com" && url.pathname === "/send"
          ? url.searchParams.get("phone") ?? ""
          : "";
    if (!/^\d{7,15}$/.test(recipient)) return null;

    return url.toString();
  } catch {
    return null;
  }
}

export const whatsappChatUrl = resolveWhatsAppChatUrl(
  process.env.NEXT_PUBLIC_STORE_WHATSAPP_URL,
);
