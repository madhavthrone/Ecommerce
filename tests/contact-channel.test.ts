import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { resolveWhatsAppChatUrl } from "../lib/store-social-links.ts";

const repoRoot = path.resolve(import.meta.dirname, "..");

test("WhatsApp links require an explicitly configured secure contact URL", () => {
  assert.equal(resolveWhatsAppChatUrl(undefined), null);
  assert.equal(resolveWhatsAppChatUrl("   "), null);
  assert.equal(resolveWhatsAppChatUrl("http://wa.me/1234567890"), null);
  assert.equal(resolveWhatsAppChatUrl("https://example.com/contact"), null);
  assert.equal(resolveWhatsAppChatUrl("https://wa.me/contact"), null);
  assert.equal(
    resolveWhatsAppChatUrl("https://wa.me/1234567890"),
    "https://wa.me/1234567890",
  );
  assert.equal(
    resolveWhatsAppChatUrl(
      "https://api.whatsapp.com/send?phone=1234567890",
    ),
    "https://api.whatsapp.com/send?phone=1234567890",
  );
});

test("public catalogue surfaces do not contain hardcoded phone contact details", async () => {
  const publicFiles = [
    "app/layout.tsx",
    "app/agent-home/route.ts",
    "components/store/home-storefront.tsx",
    "public/llms.txt",
  ];

  for (const relativePath of publicFiles) {
    const contents = await readFile(path.join(repoRoot, relativePath), "utf8");
    assert.doesNotMatch(contents, /storePhoneNumber|tel:|telephone/i, relativePath);
  }
});
