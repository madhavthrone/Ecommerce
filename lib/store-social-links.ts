export const instagramProfileUrl = "https://www.instagram.com/vrajwasi.in/";

const DEFAULT_WHATSAPP_CHAT_URL = "https://wa.me/+916398906996";

function resolveValidatedWhatsAppUrl(
  configuredUrl: string | undefined,
): URL | null {
  const trimmedUrl = configuredUrl?.trim();
  if (!trimmedUrl) return null;

  try {
    const url = new URL(trimmedUrl);
    if (url.protocol !== "https:" || url.username || url.password || url.port) {
      return null;
    }

    const rawRecipient =
      url.hostname === "wa.me"
        ? url.pathname.slice(1)
        : url.hostname === "api.whatsapp.com" && url.pathname === "/send"
          ? url.searchParams.get("phone") ?? ""
          : "";
    const recipient = rawRecipient.trim().replace(/^\+/, "");
    if (!/^\d{7,15}$/.test(recipient)) return null;

    if (url.hostname === "wa.me") {
      url.pathname = `/${recipient}`;
    } else {
      url.searchParams.set("phone", recipient);
    }

    return url;
  } catch {
    return null;
  }
}

export function resolveWhatsAppChatUrl(
  configuredUrl: string | undefined,
): string | null {
  return resolveValidatedWhatsAppUrl(configuredUrl)?.toString() ?? null;
}

export function resolveWhatsAppPhoneNumber(
  configuredUrl: string | undefined,
): string | null {
  const url = resolveValidatedWhatsAppUrl(configuredUrl);
  if (!url) return null;

  const recipient =
    url.hostname === "wa.me"
      ? url.pathname.slice(1)
      : url.searchParams.get("phone") ?? "";
  return recipient ? `+${recipient}` : null;
}

const configuredWhatsAppUrl =
  process.env.NEXT_PUBLIC_STORE_WHATSAPP_URL?.trim() ||
  DEFAULT_WHATSAPP_CHAT_URL;

export const whatsappChatUrl = resolveWhatsAppChatUrl(configuredWhatsAppUrl);
export const storePhoneNumber =
  resolveWhatsAppPhoneNumber(configuredWhatsAppUrl);
