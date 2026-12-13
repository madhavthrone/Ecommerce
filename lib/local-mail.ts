import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  createLocalOtpEmailPreview,
  type OtpEmailPurpose,
} from "@/lib/otp-email-template";

export async function captureLocalVerificationOtp(
  email: string,
  otp: string,
  purpose: OtpEmailPurpose = "email-verification",
) {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Local email capture is disabled in production.");
  }

  const directory = path.join(process.cwd(), ".local-mail");
  await mkdir(directory, { recursive: true });

  const filePath = path.join(directory, `${randomUUID()}.html`);
  const html = createLocalOtpEmailPreview(email, otp, purpose);
  await writeFile(filePath, html, { encoding: "utf8", flag: "wx" });

  console.info("Local verification code captured at:", filePath);
}
