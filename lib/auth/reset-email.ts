import "server-only";

import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function deliverPasswordReset(email: string, url: string) {
  const apiKey = (process.env.RESEND_API_KEY ?? process.env.RESEND ?? "").trim();
  const from = process.env.RESEND_FROM_EMAIL?.trim() ?? "";

  if (process.env.NODE_ENV !== "production" && (!apiKey || !from)) {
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
  if (!apiKey || !from) {
    throw new Error("Password reset email delivery is not configured.");
  }

  const safeUrl = escapeHtml(url);
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [email],
      subject: "Reset your Tulsimalas password",
      html: `<p>Reset your Tulsimalas password using this link:</p><p><a href="${safeUrl}">Reset password</a></p><p>This link expires in one hour.</p>`,
      text: `Reset your Tulsimalas password: ${url}\nThis link expires in one hour.`,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new Error("Password reset email delivery failed.");
  }
}
