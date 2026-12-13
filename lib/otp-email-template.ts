export type OtpEmailPurpose =
  | "email-verification"
  | "admin-two-factor"
  | "account-deletion";

type OtpEmailCopy = {
  subject: string;
  eyebrow: string;
  heading: string;
  introduction: string;
  securityNote: string;
};

type OtpEmailMessage = {
  subject: string;
  html: string;
  text: string;
};

const emailCopy: Record<OtpEmailPurpose, OtpEmailCopy> = {
  "email-verification": {
    subject: "Verify your Tulsimalas email address",
    eyebrow: "EMAIL VERIFICATION",
    heading: "Verify your email",
    introduction:
      "Enter this one-time code to verify your Tulsimalas account.",
    securityNote:
      "Enter this code only on the Tulsimalas verification screen. Do not share it.",
  },
  "admin-two-factor": {
    subject: "Your Tulsimalas administrator sign-in code",
    eyebrow: "ADMINISTRATOR SECURITY",
    heading: "Confirm your admin sign-in",
    introduction:
      "Enter this one-time code to complete administrator two-step verification.",
    securityNote:
      "If you did not request this code, do not use or share it.",
  },
  "account-deletion": {
    subject: "Confirm your Tulsimalas account deletion request",
    eyebrow: "ACCOUNT SECURITY",
    heading: "Confirm account deletion",
    introduction:
      "Enter this one-time code to confirm your request to delete your account.",
    securityNote:
      "If you did not request account deletion, do not use or share this code.",
  },
};

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildOtpEmailMessage(
  otp: string,
  purpose: OtpEmailPurpose,
  previewRecipient?: string,
): OtpEmailMessage {
  const copy = emailCopy[purpose];
  const safeOtp = escapeHtml(otp);
  const safePreviewRecipient = previewRecipient
    ? escapeHtml(previewRecipient)
    : undefined;
  const previewNote = safePreviewRecipient
    ? `<p style="margin:0 auto 16px;max-width:600px;color:#777a72;font-size:12px;line-height:18px;">Local email preview for ${safePreviewRecipient}</p>`
    : "";
  const text = [
    "Tulsimalas",
    "",
    copy.heading,
    copy.introduction,
    "",
    `Your one-time code: ${otp}`,
    "This code expires in five minutes and can only be used once.",
    copy.securityNote,
  ].join("\n");

  return {
    subject: copy.subject,
    text,
    html: `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${copy.subject}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f2f1eb;font-family:Arial,Helvetica,sans-serif;color:#20231f;">
    <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="width:100%;background-color:#f2f1eb;">
      <tr>
        <td align="center" style="padding:32px 16px;">
          ${previewNote}
          <table role="presentation" width="600" border="0" cellspacing="0" cellpadding="0" style="width:100%;max-width:600px;border:1px solid #e3e4dc;background-color:#ffffff;">
            <tr>
              <td style="padding:22px 30px;background-color:#20231f;">
                <p style="margin:0;color:#ffffff;font-size:20px;font-weight:700;letter-spacing:0.14em;">TULSIMALAS<span style="color:#b8c5b3;">.</span></p>
              </td>
            </tr>
            <tr>
              <td style="padding:36px 30px 32px;">
                <p style="margin:0 0 12px;color:#687461;font-size:11px;font-weight:700;letter-spacing:0.16em;">${copy.eyebrow}</p>
                <h1 style="margin:0 0 14px;color:#20231f;font-size:28px;font-weight:600;line-height:1.25;">${copy.heading}</h1>
                <p style="margin:0 0 26px;color:#555a52;font-size:15px;line-height:1.7;">${copy.introduction}</p>
                <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="width:100%;border:1px solid #e2e7dd;background-color:#f4f6f1;">
                  <tr>
                    <td align="center" style="padding:20px 12px;color:#26382f;font-family:Arial,Helvetica,sans-serif;font-size:30px;font-weight:700;letter-spacing:0.3em;line-height:1.2;white-space:nowrap;">${safeOtp}</td>
                  </tr>
                </table>
                <p style="margin:16px 0 0;color:#777a72;font-size:13px;line-height:1.6;">This code expires in five minutes and can only be used once.</p>
                <p style="margin:20px 0 0;color:#555a52;font-size:13px;line-height:1.7;">${copy.securityNote}</p>
              </td>
            </tr>
            <tr>
              <td style="padding:18px 30px;border-top:1px solid #e7e8e1;background-color:#fafaf7;">
                <p style="margin:0;color:#777a72;font-size:12px;line-height:1.6;">Automated security message from Tulsimalas.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`,
  };
}

export function createOtpEmailMessage(
  otp: string,
  purpose: OtpEmailPurpose = "email-verification",
) {
  return buildOtpEmailMessage(otp, purpose);
}

export function createLocalOtpEmailPreview(
  email: string,
  otp: string,
  purpose: OtpEmailPurpose = "email-verification",
) {
  return buildOtpEmailMessage(otp, purpose, email).html;
}
