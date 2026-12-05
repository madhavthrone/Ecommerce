import assert from "node:assert/strict";
import test from "node:test";
import { parseProductMarkdown } from "../lib/product-markdown.ts";

test("product descriptions parse headings, inline styles, and lists", () => {
  const blocks = parseProductMarkdown(
    "## Details\nMade with **natural** *beads*.\n\n- 108 beads\n- `hand knotted`",
  );

  assert.deepEqual(blocks.map((block) => block.type), [
    "heading",
    "paragraph",
    "unordered-list",
  ]);
  assert.deepEqual(blocks[1].type === "paragraph" ? blocks[1].content : [], [
    { type: "text", value: "Made with " },
    { type: "strong", value: "natural" },
    { type: "text", value: " " },
    { type: "emphasis", value: "beads" },
    { type: "text", value: "." },
  ]);
});

test("product descriptions allow safe links and keep unsafe links and HTML as text", () => {
  const blocks = parseProductMarkdown(
    "[Details](/product/ABC) [External](https://example.com) [Unsafe](javascript:alert) <img src=x>",
  );
  const inline = blocks[0];

  assert.equal(inline.type, "paragraph");
  if (inline.type !== "paragraph") return;
  assert.deepEqual(
    inline.content.filter((token) => token.type === "link"),
    [
      {
        type: "link",
        value: "Details",
        href: "/product/ABC",
        external: false,
      },
      {
        type: "link",
        value: "External",
        href: "https://example.com/",
        external: true,
      },
    ],
  );
  assert.ok(inline.content.some(
    (token) => token.type === "text" && token.value.includes("[Unsafe]"),
  ));
  assert.ok(inline.content.some(
    (token) => token.type === "text" && token.value.includes("<img src=x>"),
  ));
});
