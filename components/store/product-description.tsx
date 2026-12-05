"use client";

import type { ProductMarkdownInline } from "@/lib/product-markdown";
import { parseProductMarkdown } from "@/lib/product-markdown";

export function ProductDescription({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  const blocks = parseProductMarkdown(text);
  if (!blocks.length) return null;

  return (
    <div className={`product-description ${className}`.trim()}>
      {blocks.map((block, index) => {
        const key = `${block.type}-${index}`;
        if (block.type === "paragraph") {
          return <p key={key}>{renderInline(block.content)}</p>;
        }
        if (block.type === "heading") {
          return <h3 key={key}>{renderInline(block.content)}</h3>;
        }
        if (block.type === "quote") {
          return <blockquote key={key}>{renderInline(block.content)}</blockquote>;
        }
        if (block.type === "unordered-list" || block.type === "ordered-list") {
          const List = block.type === "unordered-list" ? "ul" : "ol";
          return (
            <List key={key}>
              {block.items.map((item, itemIndex) => (
                <li key={`${key}-${itemIndex}`}>{renderInline(item)}</li>
              ))}
            </List>
          );
        }
        return <hr key={key} />;
      })}
    </div>
  );
}

function renderInline(tokens: ProductMarkdownInline[]) {
  return tokens.flatMap((token, index) => {
    const key = `${token.type}-${index}`;
    if (token.type === "text") {
      return token.value.split("\n").flatMap((line, lineIndex) =>
        lineIndex === 0
          ? [line]
          : [
              <br key={`${key}-break-${lineIndex}`} />,
              line,
            ],
      );
    }
    if (token.type === "strong") return <strong key={key}>{token.value}</strong>;
    if (token.type === "emphasis") return <em key={key}>{token.value}</em>;
    if (token.type === "code") return <code key={key}>{token.value}</code>;
    return (
      <a
        href={token.href}
        key={key}
        rel={token.external ? "noreferrer" : undefined}
        target={token.external ? "_blank" : undefined}
      >
        {token.value}
      </a>
    );
  });
}
