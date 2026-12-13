import "server-only";

import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  hasAnyEmailDeliveryConfiguration,
  hasEmailDeliveryConfiguration,
  sendEmail,
} from "@/lib/email-delivery";

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function deliverPasswordReset(email: string, url: string) {
  if (
    process.env.NODE_ENV !== "production" &&
    !hasEmailDeliveryConfiguration()
  ) {
    if (
      hasAnyEmailDeliveryConfiguration() &&
      !hasEmailDeliveryConfiguration()
    ) {
      console.warn(
        "SMTP is partially configured; using local email capture until SMTP_USER and SMTP_PASSWORD are set.",
      );
    }
    const directory = path.join(process.cwd(), ".local-mail");
    await mkdir(directory, { recursive: true });
    const filePath = path.join(directory, `${randomUUID()}-password-reset.html`);
    const safeEmail = escapeHtml(email);
    const safeUrl = escapeHtml(url);
    await writeFile(
      filePath,
      `<!doctype html><html lang="en"><meta charset="utf-8"><title>Password reset</title><body><p>Recipient: ${safeEmail}</p><p><a href="${safeUrl}">Reset password</a></p></body></html>`,
      { encoding: "utf8", flag: "wx" },
    );
    console.info("Local password reset email captured.");
    return;
  }

  const safeUrl = escapeHtml(url);
  await sendEmail({
    to: email,
    subject: "Reset your Tulsimalas password",
    html: `<p>Reset your Tulsimalas password using this link:</p><p><a href="${safeUrl}">Reset password</a></p><p>This link expires in one hour.</p>`,
    text: `Reset your Tulsimalas password: ${url}\nThis link expires in one hour.`,
  });
}
