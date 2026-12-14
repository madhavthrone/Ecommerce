import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const repoRoot = path.resolve(import.meta.dirname, "..");

test("signed-out header reminders recur below the profile icon and can be snoozed once", async () => {
  const header = await readFile(
    path.join(repoRoot, "components", "store", "site-header.tsx"),
    "utf8",
  );
  const styles = await readFile(
    path.join(repoRoot, "app", "globals.css"),
    "utf8",
  );

  assert.match(header, /const signInReminderIntervalMs = 120_000/);
  assert.match(header, /const signInReminderDurationMs = 7_000/);
  assert.match(header, /window\.setInterval\(\s*showReminder/);
  assert.match(header, /className="header-sign-in-reminder__action"/);
  assert.match(header, /setShowSignInReminder\(false\);/);
  assert.match(header, /currentPath\.startsWith\("\/admin"\)/);
  assert.match(styles, /\.header-sign-in-reminder__action\s*\{/);
});
