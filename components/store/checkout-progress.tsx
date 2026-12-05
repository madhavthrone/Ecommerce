"use client";

import Link from "next/link";
import { Fragment } from "react";

export type CheckoutStep = "cart" | "address" | "confirm";

const steps: { id: CheckoutStep; label: string }[] = [
  { id: "cart", label: "Cart" },
  { id: "address", label: "Address" },
  { id: "confirm", label: "Confirm your order" },
];

export function CheckoutProgress({
  currentStep,
  onStepChange,
}: {
  currentStep: CheckoutStep;
  onStepChange?: (step: Exclude<CheckoutStep, "cart">) => void;
}) {
  const currentIndex = steps.findIndex((step) => step.id === currentStep);

  return (
    <nav aria-label="Order progress" className="checkout-progress">
      <ol className="checkout-progress__list">
        {steps.map((step, index) => (
          <Fragment key={step.id}>
            <li className="checkout-progress__stage">
              {step.id === "cart" && currentStep !== "cart" ? (
                <Link
                  aria-label="Step 1: Cart"
                  className="checkout-progress__step is-complete"
                  href="/cart"
                >
                  <span className="checkout-progress__number">1</span>
                  <span>{step.label}</span>
                </Link>
              ) : step.id === "address" &&
                currentStep === "confirm" &&
                onStepChange ? (
                <button
                  aria-label="Return to step 2: Address"
                  className="checkout-progress__step is-complete"
                  onClick={() => onStepChange("address")}
                  type="button"
                >
                  <span className="checkout-progress__number">2</span>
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
    </nav>
  );
}
