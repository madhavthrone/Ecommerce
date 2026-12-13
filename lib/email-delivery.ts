import "server-only";

import { createTransport } from "nodemailer";
import { captureLocalVerificationOtp } from "@/lib/local-mail";

type OutgoingEmail = {
  to: string;
  subject: string;
  html: string;
  text: string;
};

function hasValue(value: string | undefined) {
  return Boolean(value?.trim());
}

export function hasEmailDeliveryConfiguration() {
  return hasValue(process.env.SMTP_USER) && hasValue(process.env.SMTP_PASSWORD);
}

export function hasAnyEmailDeliveryConfiguration() {
  return [
    process.env.SMTP_HOST,
    process.env.SMTP_PORT,
    process.env.SMTP_USER,
    process.env.SMTP_PASSWORD,
    process.env.SMTP_FROM,
  ].some(hasValue);
}

function getSmtpConfiguration() {
  const user = process.env.SMTP_USER?.trim() ?? "";
  const password = process.env.SMTP_PASSWORD ?? "";
  if (!user || !password) {
    throw new Error("Configure SMTP_USER and SMTP_PASSWORD to send email.");
  }

  const port = Number(process.env.SMTP_PORT?.trim() || "465");
  if (port !== 465 && port !== 587) {
    throw new Error("SMTP_PORT must be 465 or 587 for Hostinger email.");
  }

  return {
    host: process.env.SMTP_HOST?.trim() || "smtp.hostinger.com",
    port,
    secure: port === 465,
    requireTLS: port === 587,
    auth: { user, pass: password },
    from: process.env.SMTP_FROM?.trim() || user,
  };
}

export async function sendEmail(message: OutgoingEmail) {
  const configuration = getSmtpConfiguration();
  const transporter = createTransport({
    host: configuration.host,
    port: configuration.port,
    secure: configuration.secure,
    requireTLS: configuration.requireTLS,
    auth: configuration.auth,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
    tls: { minVersion: "TLSv1.2" },
  });

  try {
    await transporter.sendMail({
      from: configuration.from,
      to: message.to,
      subject: message.subject,
      html: message.html,
      text: message.text,
    });
  } catch (error) {
    const errorCode =
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      typeof error.code === "string" &&
      /^[A-Z0-9_]+$/.test(error.code)
        ? error.code
        : "UNKNOWN";
    console.error("Hostinger SMTP email delivery failed.", { errorCode });
    throw new Error(
      "Email delivery failed. Check the Hostinger SMTP settings and try again.",
    );
  }
}

function warnForPartialSmtpConfiguration() {
  if (
    hasAnyEmailDeliveryConfiguration() &&
    !hasEmailDeliveryConfiguration()
  ) {
    console.warn(
      "SMTP is partially configured; using local email capture until SMTP_USER and SMTP_PASSWORD are set.",
    );
  }
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function deliverVerificationOtp(email: string, otp: string) {
  if (
    process.env.NODE_ENV !== "production" &&
    !hasEmailDeliveryConfiguration()
  ) {
    warnForPartialSmtpConfiguration();
    await captureLocalVerificationOtp(email, otp);
    return;
  }

  const safeOtp = escapeHtml(otp);
  await sendEmail({
    to: email,
    subject: "Your Tulsimalas verification code",
    html: `<p>Your Tulsimalas verification code is <strong>${safeOtp}</strong>.</p><p>It expires in five minutes and can only be used once.</p>`,
    text: `Your Tulsimalas verification code is ${otp}. It expires in five minutes and can only be used once.`,
  });
}
