export const INSTAGRAM_SHORTCODE_PATTERN = /^[A-Za-z0-9_-]{5,20}$/;

/** Accepts a permalink or a narrow Instagram blockquote/iframe snippet. Never returns caller HTML. */
export function parseInstagramInput(input: string): {
  shortcode: string;
  url: string;
} {
  const value = input.trim();
  if (!value || /<\s*script\b/i.test(value)) {
    throw new Error("Paste a valid Instagram reel link or embed snippet.");
  }

  let candidate = value;
  if (value.includes("<")) {
    if (!/^\s*<(?:blockquote|iframe)\b/i.test(value)) {
      throw new Error("Paste only an Instagram reel link or an official Instagram embed snippet.");
    }
    const blockquote = value.match(/<blockquote\b[^>]*\bdata-instgrm-permalink\s*=\s*(["'])(.*?)\1[^>]*>/i);
    const iframe = value.match(/<iframe\b[^>]*\bsrc\s*=\s*(["'])(.*?)\1[^>]*>/i);
    candidate = blockquote?.[2] ?? iframe?.[2] ?? "";
  }

  if (/^(?:www\.)?instagram\.com\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate.startsWith("//") ? `https:${candidate}` : candidate);
  } catch {
    throw new Error("Paste a valid Instagram reel link or embed snippet.");
  }

  if (
    parsed.protocol !== "https:" ||
    !["instagram.com", "www.instagram.com"].includes(parsed.hostname.toLowerCase()) ||
    parsed.username || parsed.password
  ) {
    throw new Error("Use a link hosted on instagram.com.");
  }

  const match = parsed.pathname.match(/^\/(?:reel|reels|p|tv)\/([A-Za-z0-9_-]{5,20})(?:\/embed)?\/?$/i);
  if (!match || !INSTAGRAM_SHORTCODE_PATTERN.test(match[1])) {
    throw new Error("The Instagram link does not contain a valid post or reel code.");
  }
  return { shortcode: match[1], url: `https://www.instagram.com/reel/${match[1]}/` };
}
