import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

export function validRazorpaySignature(payload: string | Buffer, secret: string, signature: string) {
  if (!/^[a-f0-9]{64}$/i.test(signature)) return false;
  const expected = createHmac("sha256", secret).update(payload).digest();
  return timingSafeEqual(expected, Buffer.from(signature, "hex"));
}

export const RAZORPAY_MIN_AMOUNT_PAISE = 100;

export function getRazorpayErrorCode(payload: unknown): string | null {
  if (
    typeof payload !== "object" ||
    payload === null ||
    !("error" in payload) ||
    typeof payload.error !== "object" ||
    payload.error === null ||
    !("code" in payload.error) ||
    typeof payload.error.code !== "string" ||
    !/^[A-Z][A-Z0-9_]{0,63}$/.test(payload.error.code)
  ) {
    return null;
  }

  return payload.error.code;
}

export function getRazorpayOrderFailureMessage(code: string | null): string {
  const detail = code
    ? ` (${code})`
    : "";
  const guidance =
    code === "AUTHENTICATION_ERROR"
      ? " Verify that the server-side key ID and secret belong to the same Razorpay account."
      : code === "GATEWAY_ERROR" || code === "SERVER_ERROR"
        ? " Please retry shortly."
        : code === "BAD_REQUEST_ERROR"
          ? " Verify the payment account settings and retry."
          : "";

  return `Razorpay could not prepare payment${detail}.${guidance} Your order remains unpaid.`;
}

const configSchema = z.object({
  keyId: z.string().regex(/^rzp_(test|live)_[A-Za-z0-9]+$/),
  keySecret: z.string().min(1),
  webhookSecret: z.string().min(1),
});

export function getRazorpayConfig() {
  const parsed = configSchema.safeParse({
    keyId: process.env.RAZORPAY_KEY_ID,
    keySecret: process.env.RAZORPAY_KEY_SECRET,
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET,
  });
  return parsed.success ? parsed.data : null;
}

export function getRazorpayCheckoutConfig() {
  const parsedKeyId = z
    .string()
    .regex(/^rzp_(test|live)_[A-Za-z0-9]+$/)
    .safeParse(process.env.RAZORPAY_KEY_ID);
  const keyId = parsedKeyId.success ? parsedKeyId.data : null;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  return keyId && keySecret ? { keyId, keySecret } : null;
}
