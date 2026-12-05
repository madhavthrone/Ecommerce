"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { authClient } from "@/lib/auth-client";
import { broadcastSessionEvent } from "@/lib/session-sync";

export function EmailVerificationPanel({
  email,
  initialCodeSent = false,
  onVerified,
}: {
  email: string;
  initialCodeSent?: boolean;
  onVerified?: () => void;
}) {
  const router = useRouter();
  const [codeSent, setCodeSent] = useState(initialCodeSent);
  const [codeDigits, setCodeDigits] = useState<string[]>(() =>
    Array.from({ length: 6 }, () => ""),
  );
  const [isSending, setIsSending] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [message, setMessage] = useState(
    initialCodeSent
      ? "A six-digit code was sent. In local development, open the latest message in .local-mail."
      : "",
  );
  const [error, setError] = useState("");
  const codeInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const code = codeDigits.join("");

  async function sendCode() {
    if (isSending || isVerifying) return;
    setIsSending(true);
    setMessage("");
    setError("");

    try {
      const result = await authClient.emailOtp.sendVerificationOtp({
        email,
        type: "email-verification",
      });
      if (result.error) {
        throw new Error(
          result.error.message ?? "Could not send a verification code.",
        );
      }

      setCodeSent(true);
      setCodeDigits(Array.from({ length: 6 }, () => ""));
      setMessage(
        "A six-digit code was sent. In local development, open the latest message in .local-mail.",
      );
      window.setTimeout(() => codeInputRefs.current[0]?.focus(), 0);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not send a verification code.",
      );
    } finally {
      setIsSending(false);
    }
  }

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isVerifying || isSending) return;
    setIsVerifying(true);
    setMessage("");
    setError("");

    try {
      const result = await authClient.emailOtp.verifyEmail({ email, otp: code });
      if (result.error) {
        throw new Error(
          result.error.message ?? "That code could not be verified.",
        );
      }
      if (!result.data?.status) {
        throw new Error("That code could not be verified.");
      }

      broadcastSessionEvent("sign-in");
      setMessage("Email verified.");
      if (onVerified) {
        onVerified();
      } else {
        router.refresh();
      }
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "That code could not be verified.",
      );
    } finally {
      setIsVerifying(false);
    }
  }

  return (
    <section
      aria-label="Email verification"
      className="email-verification-panel"
    >
      <p className="section-kicker">Email verification</p>
      <p className="email-verification-panel__copy">
        Verify <strong>{email}</strong> with a six-digit code. Codes expire
        after five minutes.
      </p>
      {codeSent ? (
        <form className="email-verification-panel__form" onSubmit={verifyCode}>
          <div className="account-field">
            <span id="email-verification-code-label">Verification code</span>
            <div
              aria-labelledby="email-verification-code-label"
              className="email-verification-panel__code-inputs"
              role="group"
            >
              {codeDigits.map((digit, index) => {
                const disabled =
                  isSending || isVerifying || (index > 0 && !codeDigits[index - 1]);
                return (
                  <input
                    aria-label={`Verification code digit ${index + 1} of 6`}
                    aria-invalid={Boolean(error)}
                    autoComplete={index === 0 ? "one-time-code" : "off"}
                    className="email-verification-panel__digit"
                    disabled={disabled}
                    inputMode="numeric"
                    key={index}
                    maxLength={index === 0 ? 6 : 1}
                    onChange={(event) => {
                      const enteredDigits = event.currentTarget.value
                        .replace(/\D/g, "")
                        .slice(0, 6 - index)
                        .split("");
                      setCodeDigits((current) => {
                        const next = [...current];
                        enteredDigits.forEach((value, offset) => {
                          next[index + offset] = value;
                        });
                        if (!enteredDigits.length) {
                          next.fill("", index);
                        } else if (enteredDigits.length > 1) {
                          next.fill("", index + enteredDigits.length);
                        }
                        return next;
                      });
                      if (error) setError("");
                      if (enteredDigits.length && index < 5) {
                        const focusIndex = Math.min(
                          index + enteredDigits.length,
                          5,
                        );
                        window.setTimeout(
                          () => codeInputRefs.current[focusIndex]?.focus(),
                          0,
                        );
                      }
                    }}
                    onFocus={(event) => event.currentTarget.select()}
                    onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
                      if (
                        event.key === "Backspace" &&
                        !codeDigits[index] &&
                        index > 0
                      ) {
                        event.preventDefault();
                        codeInputRefs.current[index - 1]?.focus();
                      } else if (event.key === "ArrowLeft" && index > 0) {
                        codeInputRefs.current[index - 1]?.focus();
                      } else if (
                        event.key === "ArrowRight" &&
                        index < 5 &&
                        codeDigits[index]
                      ) {
                        codeInputRefs.current[index + 1]?.focus();
                      }
                    }}
                    onPaste={(event) => {
                      const pastedDigits = event.clipboardData
                        .getData("text")
                        .replace(/\D/g, "")
                        .slice(0, 6 - index);
                      if (!pastedDigits) return;
                      event.preventDefault();
                      setError("");
                      setCodeDigits((current) => {
                        const next = [...current];
                        pastedDigits.split("").forEach((value, offset) => {
                          next[index + offset] = value;
                        });
                        next.fill("", index + pastedDigits.length);
                        return next;
                      });
                      const focusIndex = Math.min(
                        index + pastedDigits.length,
                        5,
                      );
                      window.setTimeout(
                        () => codeInputRefs.current[focusIndex]?.focus(),
                        0,
                      );
                    }}
                    pattern="[0-9]"
                    ref={(element) => {
                      codeInputRefs.current[index] = element;
                    }}
                    required
                    type="text"
                    value={digit}
                  />
                );
              })}
            </div>
          </div>
          <div className="email-verification-panel__actions">
            <button
              className="account-primary-link"
              disabled={isVerifying || isSending || code.length !== 6}
              type="submit"
            >
              {isVerifying ? "Verifying…" : "Verify email"}
            </button>
            <button
              className="account-secondary-link"
              disabled={isVerifying || isSending}
              onClick={() => void sendCode()}
              type="button"
            >
              {isSending ? "Sending…" : "Resend code"}
            </button>
          </div>
        </form>
      ) : (
        <button
          className="account-primary-link"
          disabled={isSending}
          onClick={() => void sendCode()}
          type="button"
        >
          {isSending ? "Sending…" : "Send verification code"}
        </button>
      )}
      {message ? (
        <p className="email-verification-panel__message" role="status">
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="account-message" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}
