import "server-only";

import { captureLocalVerificationOtp } from "@/lib/local-mail";

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function hasResendDeliveryConfiguration() {
  const apiKey = (
    process.env.RESEND_API_KEY ??
    process.env.RESEND ??
    ""
  ).trim();
  return Boolean(apiKey && process.env.RESEND_FROM_EMAIL?.trim());
}

export async function deliverVerificationOtp(email: string, otp: string) {
  const apiKey = (
    process.env.RESEND_API_KEY ??
    process.env.RESEND ??
    ""
  ).trim();
  const from = process.env.RESEND_FROM_EMAIL?.trim() ?? "";

  if (!hasResendDeliveryConfiguration() && process.env.NODE_ENV !== "production") {
    if (apiKey || from) {
      console.warn(
        "Resend is partially configured; using local OTP capture until both required settings are present.",
      );
    }
    await captureLocalVerificationOtp(email, otp);
    return;
  }

  if (!apiKey || !from) {
    throw new Error(
      "Configure both RESEND_API_KEY and RESEND_FROM_EMAIL to send verification emails.",
    );
  }

  const safeOtp = escapeHtml(otp);
  let response: Response;
  try {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [email],
        subject: "Your Tulsimalas verification code",
        html: `<p>Your Tulsimalas verification code is <strong>${safeOtp}</strong>.</p><p>It expires in five minutes and can only be used once.</p>`,
        text: `Your Tulsimalas verification code is ${otp}. It expires in five minutes and can only be used once.`,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    const timedOut =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError");
    console.error("Resend verification delivery failed.", {
      reason: timedOut ? "timeout" : "network",
    });
    throw new Error(
      timedOut
        ? "Email delivery timed out. Please try sending a new code."
        : "Could not reach the email provider. Please try again.",
    );
  }

  if (!response.ok) {
    console.error("Resend rejected verification delivery.", {
      status: response.status,
    });
    throw new Error(
      response.status === 401
        ? "Resend rejected the API key. Check the server email configuration."
        : response.status === 403
          ? "Resend rejected the sender address. Verify its domain and sender settings."
          : "Email delivery failed. Please check the provider configuration and try again.",
    );
  }
}
