import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import {
  resolveWhatsAppChatUrl,
  resolveWhatsAppPhoneNumber,
} from "../lib/store-social-links.ts";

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
  assert.equal(
    resolveWhatsAppPhoneNumber("https://wa.me/+1234567890"),
    "+1234567890",
  );
  assert.equal(
    resolveWhatsAppPhoneNumber("https://api.whatsapp.com/send?phone=1234567890"),
    "+1234567890",
  );
  assert.equal(resolveWhatsAppPhoneNumber("https://wa.me/contact"), null);
});

test("the approved WhatsApp number is exposed in the call link and Organization schema", async () => {
  const [layout, footer] = await Promise.all([
    readFile(path.join(repoRoot, "app/layout.tsx"), "utf8"),
    readFile(path.join(repoRoot, "components/store/site-footer.tsx"), "utf8"),
  ]);
  assert.match(layout, /telephone:\s*storePhoneNumber/);
  assert.match(footer, /href=\{`tel:\$\{storePhoneNumber\}`\}/);
  assert.match(footer, /\{storePhoneNumber\}/);
});

test("public catalogue content does not include telephone contact details", async () => {
  const catalogueFiles = [
    "app/agent-home/route.ts",
    "components/store/home-storefront.tsx",
    "public/llms.txt",
  ];

  for (const relativePath of catalogueFiles) {
    const contents = await readFile(path.join(repoRoot, relativePath), "utf8");
    assert.doesNotMatch(contents, /storePhoneNumber|tel:|telephone/i, relativePath);
  }
});
