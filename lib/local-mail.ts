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

export async function captureLocalVerificationOtp(
  email: string,
  otp: string,
) {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Local email capture is disabled in production.");
  }

  const directory = path.join(process.cwd(), ".local-mail");
  await mkdir(directory, { recursive: true });

  const filePath = path.join(directory, `${randomUUID()}.html`);
  const safeEmail = escapeHtml(email);
  const safeOtp = escapeHtml(otp);
  const html = `<!doctype html>
<html lang="en">
  <meta charset="utf-8">
  <title>Tulsimalas email verification code</title>
  <body style="font: 16px Arial, sans-serif; max-width: 640px; margin: 48px auto; line-height: 1.6">
    <h1>Verify your Tulsimalas account</h1>
    <p>Recipient: ${safeEmail}</p>
    <p>Your one-time verification code is <strong>${safeOtp}</strong>.</p>
    <p>This code expires in five minutes and can only be used once.</p>
  </body>
</html>`;
  await writeFile(filePath, html, { encoding: "utf8", flag: "wx" });

  console.info("Local verification code captured at:", filePath);
}
