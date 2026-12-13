import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { isSameOriginRequest } from "../lib/request-origin.ts";

test("origin guard accepts the public site origin behind a reverse proxy", () => {
  assert.equal(
    isSameOriginRequest(
      "http://internal-service/api/admin/uploads",
      "https://tulsimalas.in",
      "https://tulsimalas.in",
    ),
    true,
  );
});

test("origin guard accepts the request origin for local and direct deployments", () => {
  assert.equal(
    isSameOriginRequest(
      "http://localhost:3000/api/admin/uploads",
      "http://localhost:3000",
      "https://tulsimalas.in",
    ),
    true,
  );
});

test("origin guard rejects foreign, malformed, and missing origins", () => {
  assert.equal(
    isSameOriginRequest(
      "https://tulsimalas.in/api/admin/uploads",
      "https://attacker.example",
      "https://tulsimalas.in",
    ),
    false,
  );
  assert.equal(
    isSameOriginRequest(
      "https://tulsimalas.in/api/admin/uploads",
      "not-an-origin",
      "https://tulsimalas.in",
    ),
    false,
  );
  assert.equal(
    isSameOriginRequest(
      "https://tulsimalas.in/api/admin/uploads",
      null,
      "https://tulsimalas.in",
    ),
    false,
  );
});

test("admin same-origin guard uses the configured canonical site origin", async () => {
  const source = await readFile(
    new URL("../lib/admin-api.ts", import.meta.url),
    "utf8",
  );

  assert.match(source, /isSameOriginRequest\(/);
  assert.match(source, /getSiteOrigin\(\)/);
});
