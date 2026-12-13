"use client";

import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";

export function AdminTwoFactorGate() {
  const [otpDigits, setOtpDigits] = useState<string[]>(() =>
    Array.from({ length: 6 }, () => ""),
  );
  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState(
    "Send a six-digit code to your verified administrator email to continue.",
  );

  async function sendCode() {
    setPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/two-factor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "send" }),
        cache: "no-store",
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          message?: string;
        } | null;
        throw new Error(
          body?.message ?? "Could not send the verification code.",
        );
      }
      setSent(true);
      setMessage("Code sent. Enter it below.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not send the verification code.",
      );
    } finally {
      setPending(false);
    }
  }

  function resendCode() {
    setOtpDigits(Array.from({ length: 6 }, () => ""));
    void sendCode();
  }

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const otp = otpDigits.join("");
    if (!/^\d{6}$/.test(otp)) {
      setMessage("Enter all six digits.");
      return;
    }
    setPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/two-factor", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ otp }),
        cache: "no-store",
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          message?: string;
        } | null;
        throw new Error(body?.message ?? "Could not verify the code.");
      }
      window.location.reload();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not verify the code.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="page-shell py-12 md:py-20">
      <section
        className="admin-notice mx-auto max-w-lg"
        aria-labelledby="admin-2fa-title"
      >
        <p className="section-kicker">Administrator security</p>
        <h1
          id="admin-2fa-title"
          className="mt-4 text-4xl font-medium tracking-[-0.06em]"
        >
          Confirm it’s you.
        </h1>
        <p className="mt-4 text-sm leading-7 text-store-muted">
          Complete email verification to open the admin workspace.
        </p>
        {sent ? (
          <form className="mt-6" onSubmit={verifyCode}>
            <div className="account-field">
              <span id="admin-2fa-code-label">Six-digit code</span>
              <div
                aria-labelledby="admin-2fa-code-label"
                className="email-verification-panel__code-inputs"
                role="group"
              >
                {otpDigits.map((digit, index) => (
                  <input
                    aria-label={`Verification code digit ${index + 1} of 6`}
                    autoComplete={index === 0 ? "one-time-code" : "off"}
                    className="email-verification-panel__digit"
                    inputMode="numeric"
                    key={index}
                    maxLength={index === 0 ? 6 : 1}
                    onChange={(event) => {
                      const entered = event.currentTarget.value
                        .replace(/\D/g, "")
                        .slice(0, 6 - index);
                      setOtpDigits((current) => {
                        const next = [...current];
                        entered.split("").forEach((value, offset) => {
                          next[index + offset] = value;
                        });
                        if (!entered) next[index] = "";
                        next.fill("", index + entered.length);
                        return next;
                      });
                      if (entered && index < 5) {
                        const focusIndex = Math.min(index + entered.length, 5);
                        window.setTimeout(
                          () => otpInputRefs.current[focusIndex]?.focus(),
                          0,
                        );
                      }
                    }}
                    onFocus={(event) => event.currentTarget.select()}
                    onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
                      if (
                        event.key === "Backspace" &&
                        !otpDigits[index] &&
                        index > 0
                      ) {
                        otpInputRefs.current[index - 1]?.focus();
                      } else if (event.key === "ArrowLeft" && index > 0) {
                        otpInputRefs.current[index - 1]?.focus();
                      } else if (
                        event.key === "ArrowRight" &&
                        index < 5 &&
                        otpDigits[index]
                      ) {
                        otpInputRefs.current[index + 1]?.focus();
                      }
                    }}
                    onPaste={(event) => {
                      const pasted = event.clipboardData
                        .getData("text")
                        .replace(/\D/g, "")
                        .slice(0, 6 - index);
                      if (!pasted) return;
                      event.preventDefault();
                      setOtpDigits((current) => {
                        const next = [...current];
                        pasted.split("").forEach((value, offset) => {
                          next[index + offset] = value;
                        });
                        next.fill("", index + pasted.length);
                        return next;
                      });
                      window.setTimeout(
                        () =>
                          otpInputRefs.current[
                            Math.min(index + pasted.length, 5)
                          ]?.focus(),
                        0,
                      );
                    }}
                    pattern="[0-9]"
                    ref={(element) => {
                      otpInputRefs.current[index] = element;
                    }}
                    required
                    type="text"
                    value={digit}
                  />
                ))}
              </div>
            </div>
            <button
              className="account-primary-link mt-4"
              disabled={pending}
              type="submit"
            >
              {pending ? "Verifying…" : "Verify and continue"}
            </button>
            <button
              className="account-primary-link mt-3"
              disabled={pending}
              onClick={resendCode}
              type="button"
            >
              Resend verification code
            </button>
          </form>
        ) : (
          <button
            className="account-primary-link mt-6"
            disabled={pending}
            type="button"
            onClick={sendCode}
          >
            {pending ? "Sending…" : "Send verification code"}
          </button>
        )}
        {message ? (
          <p className="admin-local-note mt-4" role="status">
            {message}
          </p>
        ) : null}
      </section>
    </main>
  );
}
