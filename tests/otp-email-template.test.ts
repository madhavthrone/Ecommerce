import assert from "node:assert/strict";
import test from "node:test";
import {
  createLocalOtpEmailPreview,
  createOtpEmailMessage,
} from "../lib/otp-email-template.ts";

test("email verification OTP uses the branded responsive template", () => {
  const message = createOtpEmailMessage("123456");

  assert.equal(message.subject, "Verify your Tulsimalas email address");
  assert.match(message.html, /TULSIMALAS/);
  assert.match(message.html, /max-width:600px/);
  assert.match(message.html, /role="presentation"/);
  assert.match(message.html, /Verify your email/);
  assert.match(message.html, /123456/);
  assert.match(message.html, /five minutes/);
  assert.match(message.text, /can only be used once/);
});

test("admin two-factor OTP identifies the administrator sign-in purpose", () => {
  const message = createOtpEmailMessage("654321", "admin-two-factor");

  assert.match(message.subject, /administrator sign-in code/i);
  assert.match(message.html, /ADMINISTRATOR SECURITY/);
  assert.match(message.html, /two-step verification/);
  assert.match(message.text, /administrator two-step verification/i);
});

test("account deletion OTP clearly identifies its purpose", () => {
  const message = createOtpEmailMessage("654321", "account-deletion");

  assert.match(message.subject, /account deletion request/i);
  assert.match(message.html, /Confirm account deletion/);
  assert.match(message.text, /request to delete your account/);
});

test("OTP content is escaped before it is inserted into HTML", () => {
  const message = createOtpEmailMessage("<123&>");

  assert.match(message.html, /&lt;123&amp;&gt;/);
  assert.doesNotMatch(message.html, /<123&>/);
});

test("local email preview uses the same template and escapes the recipient", () => {
  const preview = createLocalOtpEmailPreview(
    "shop<admin@example.test>",
    "123456",
    "admin-two-factor",
  );

  assert.match(preview, /Local email preview for shop&lt;admin@example\.test&gt;/);
  assert.match(preview, /ADMINISTRATOR SECURITY/);
});
