export type ProductMarkdownInline =
  | { type: "text"; value: string }
  | { type: "strong"; value: string }
  | { type: "emphasis"; value: string }
  | { type: "code"; value: string }
  | { type: "link"; value: string; href: string; external: boolean };

export type ProductMarkdownBlock =
  | { type: "paragraph" | "heading" | "quote"; content: ProductMarkdownInline[] }
  | {
      type: "unordered-list" | "ordered-list";
      items: ProductMarkdownInline[][];
    }
  | { type: "rule" };

const inlinePattern =
  /(\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|\*[^*]+\*|_[^_]+_|\[[^\]]+\]\([^)]+\))/g;
const localOrigin = "https://tulsimalas.invalid";

function getSafeLink(href: string) {
  try {
    const url = new URL(href, localOrigin);
    if (
      url.origin === localOrigin &&
      href.startsWith("/") &&
      !href.startsWith("//")
    ) {
      return { href, external: false };
    }
    if (url.protocol === "https:" && url.origin !== localOrigin) {
      return { href: url.href, external: true };
    }
  } catch {
    return null;
  }
  return null;
}

function parseInline(text: string): ProductMarkdownInline[] {
  const tokens: ProductMarkdownInline[] = [];
  let cursor = 0;

  for (const match of text.matchAll(inlinePattern)) {
    const index = match.index ?? 0;
    if (index > cursor) {
      tokens.push({ type: "text", value: text.slice(cursor, index) });
    }

    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      tokens.push({ type: "strong", value: token.slice(2, -2) });
    } else if (token.startsWith("__") && token.endsWith("__")) {
      tokens.push({ type: "strong", value: token.slice(2, -2) });
    } else if (token.startsWith("`") && token.endsWith("`")) {
      tokens.push({ type: "code", value: token.slice(1, -1) });
    } else if (token.startsWith("*") && token.endsWith("*")) {
      tokens.push({ type: "emphasis", value: token.slice(1, -1) });
    } else if (token.startsWith("_") && token.endsWith("_")) {
      tokens.push({ type: "emphasis", value: token.slice(1, -1) });
    } else {
      const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      const safeLink = linkMatch ? getSafeLink(linkMatch[2]) : null;
      if (linkMatch && safeLink) {
        tokens.push({
          type: "link",
          value: linkMatch[1],
          ...safeLink,
        });
      } else {
        tokens.push({ type: "text", value: token });
      }
    }

    cursor = index + token.length;
  }

  if (cursor < text.length) {
    tokens.push({ type: "text", value: text.slice(cursor) });
  }
  return tokens;
}

export function parseProductMarkdown(markdown: string): ProductMarkdownBlock[] {
  const blocks: ProductMarkdownBlock[] = [];
  let paragraphLines: string[] = [];
  let listType: "unordered-list" | "ordered-list" | null = null;
  let listItems: ProductMarkdownInline[][] = [];

  const flushParagraph = () => {
    if (!paragraphLines.length) return;
    blocks.push({
      type: "paragraph",
      content: parseInline(paragraphLines.join("\n")),
    });
    paragraphLines = [];
  };

  const flushList = () => {
    if (!listType || !listItems.length) return;
    blocks.push({ type: listType, items: listItems });
    listType = null;
    listItems = [];
  };

  const flushTextBlocks = () => {
    flushParagraph();
    flushList();
  };

  for (const line of markdown.replace(/\r\n?/g, "\n").split("\n")) {
    if (!line.trim()) {
      flushTextBlocks();
      continue;
    }

    const heading = line.match(/^#{1,6}\s+(.+)$/);
    if (heading) {
      flushTextBlocks();
      blocks.push({ type: "heading", content: parseInline(heading[1]) });
      continue;
    }

    if (/^\s*(?:---+|\*\*\*+|___+)\s*$/.test(line)) {
      flushTextBlocks();
      blocks.push({ type: "rule" });
      continue;
    }

    const quote = line.match(/^\s*>\s?(.*)$/);
    if (quote) {
      flushTextBlocks();
      blocks.push({ type: "quote", content: parseInline(quote[1]) });
      continue;
    }

    const unorderedItem = line.match(/^\s*[-*+]\s+(.+)$/);
    const orderedItem = line.match(/^\s*\d+\.\s+(.+)$/);
    const item = unorderedItem ?? orderedItem;
    if (item) {
      flushParagraph();
      const nextListType = unorderedItem ? "unordered-list" : "ordered-list";
      if (listType !== nextListType) flushList();
      listType = nextListType;
      listItems.push(parseInline(item[1]));
      continue;
    }

    flushList();
    paragraphLines.push(line);
  }

  flushTextBlocks();
  return blocks;
}
