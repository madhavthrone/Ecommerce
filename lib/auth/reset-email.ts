import "server-only";

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function deliverPasswordReset(email: string, url: string) {
  const apiKey = (process.env.RESEND_API_KEY ?? process.env.RESEND ?? "").trim();
  const from = process.env.RESEND_FROM_EMAIL?.trim() ?? "";

  if (process.env.NODE_ENV !== "production" && (!apiKey || !from)) {
    console.info("Password reset link captured for local development.", {
      email,
      url,
    });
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
