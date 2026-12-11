type ErrorAlert = {
  source: string;
  message: string;
  digest?: string;
  route?: string;
  method?: string;
};

const lastSent = new Map<string, number>();
const ALERT_COOLDOWN_MS = 5 * 60 * 1000;

function safeMessage(message: string) {
  return message
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[redacted-email]")
    .replace(/https?:\/\/\S+/gi, "[redacted-url]")
    .slice(0, 500);
}

export async function sendErrorAlert(alert: ErrorAlert) {
  const endpoint = process.env.ERROR_ALERT_WEBHOOK_URL;
  if (!endpoint) return;
  try {
    if (new URL(endpoint).protocol !== "https:") return;
  } catch {
    console.error("Error alert webhook URL is invalid.");
    return;
  }

  const fingerprint = `${alert.source}:${alert.digest ?? alert.message}`;
  const now = Date.now();
  if (now - (lastSent.get(fingerprint) ?? 0) < ALERT_COOLDOWN_MS) return;
  lastSent.set(fingerprint, now);

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      redirect: "error",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        application: process.env.APP_NAME ?? "ecommerce",
        environment: process.env.NODE_ENV ?? "unknown",
        occurredAt: new Date(now).toISOString(),
        ...alert,
        message: safeMessage(alert.message),
      }),
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) console.error("Error alert webhook returned a non-success status.", response.status);
  } catch (error) {
    console.error("Could not deliver error alert.", error instanceof Error ? error.message : "Unknown delivery error");
  }
}
