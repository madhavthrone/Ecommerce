"use client";

import Link from "next/link";
import { Fragment } from "react";

export type CheckoutStep =
  | "bag"
  | "details"
  | "delivery"
  | "payment"
  | "review";

const steps: { id: CheckoutStep; label: string }[] = [
  { id: "bag", label: "Bag" },
  { id: "details", label: "Details" },
  { id: "delivery", label: "Delivery" },
  { id: "payment", label: "Payment" },
  { id: "review", label: "Review" },
];

export function CheckoutProgress({
  currentStep,
  onStepChange,
}: {
  currentStep: CheckoutStep;
  onStepChange?: (step: Exclude<CheckoutStep, "bag">) => void;
}) {
  const currentIndex = steps.findIndex((step) => step.id === currentStep);
  const mobileStep =
    currentStep === "bag"
      ? 1
      : currentStep === "details"
        ? 2
        : currentStep === "delivery"
          ? 3
          : 4;

  return (
    <nav aria-label="Checkout progress" className="checkout-progress">
      <ol className="checkout-progress__list">
        {steps.map((step, index) => (
          <Fragment key={step.id}>
            <li className="checkout-progress__stage">
              {step.id === "bag" && currentStep !== "bag" ? (
                <Link
                  aria-label="Step 1: Bag"
                  className="checkout-progress__step is-complete"
                  href="/cart"
                >
                  <span
                    aria-hidden="true"
                    className="checkout-progress__number"
                  >
                    ✓
                  </span>
                  <span>{step.label}</span>
                </Link>
              ) : step.id !== "bag" && index < currentIndex && onStepChange ? (
                <button
                  aria-label={`Return to step ${index + 1}: ${step.label}`}
                  className="checkout-progress__step is-complete"
                  onClick={() => {
                    if (step.id !== "bag") onStepChange(step.id);
                  }}
                  type="button"
                >
                  <span
                    aria-hidden="true"
                    className="checkout-progress__number"
                  >
                    ✓
                  </span>
                  <span>{step.label}</span>
                </button>
              ) : index === currentIndex ? (
                <span
                  aria-current="step"
                  aria-label={`Step ${index + 1}: ${step.label}`}
                  className="checkout-progress__step is-current"
                >
                  <span className="checkout-progress__number">{index + 1}</span>
                  <span>{step.label}</span>
                </span>
              ) : (
                <span
                  aria-label={`Step ${index + 1}: ${step.label}`}
                  className={`checkout-progress__step${index < currentIndex ? " is-complete" : " is-upcoming"}`}
                >
                  <span className="checkout-progress__number">{index + 1}</span>
                  <span>{step.label}</span>
                </span>
              )}
            </li>
            {index < steps.length - 1 ? (
              <li
                aria-hidden="true"
                className={`checkout-progress__track${index < currentIndex ? " is-complete" : ""}`}
              >
                <span />
              </li>
            ) : null}
          </Fragment>
        ))}
      </ol>
      <p className="checkout-progress__mobile-count" aria-hidden="true">
        {`Step ${mobileStep} of 4`}
      </p>
      <div
        aria-label={`Checkout progress, step ${mobileStep} of 4`}
        aria-valuemax={4}
        aria-valuemin={0}
        aria-valuenow={mobileStep}
        className="checkout-progress__mobile-track"
        role="progressbar"
      >
        <span style={{ width: `${(mobileStep / 4) * 100}%` }} />
      </div>
    </nav>
  );
}
