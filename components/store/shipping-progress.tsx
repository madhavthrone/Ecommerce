"use client";

import { useEffect, useMemo, useState } from "react";
import type { CartLine } from "@/components/store/cart-provider";
import { extractErrorMessage, fetchWithRetry } from "@/lib/fetch-client";
import { SAMPLE_SHIPPING_POLICY } from "@/lib/shipping";
import {
  formatPrice,
  getProductBySlug,
  products as sampleProducts,
} from "@/lib/store-data";

type Props = {
  subtotalPaise?: number;
  lines?: CartLine[];
};

function isProductPriceResponse(
  value: unknown,
): value is { product: { pricePaise: number } } {
  if (typeof value !== "object" || value === null || !("product" in value)) {
    return false;
  }
  const product = value.product;
  return (
    typeof product === "object" &&
    product !== null &&
    "pricePaise" in product &&
    typeof product.pricePaise === "number" &&
    Number.isInteger(product.pricePaise) &&
    product.pricePaise >= 0
  );
}

export function ShippingProgress({ subtotalPaise, lines = [] }: Props) {
  const lineKey = useMemo(
    () =>
      JSON.stringify(
        lines.map(({ productId, productSlug, quantity }) => [
          productId,
          productSlug,
          quantity,
        ]),
      ),
    [lines],
  );
  const [resolution, setResolution] = useState<{
    key: string;
    subtotalPaise: number | null;
    error: string;
  }>({ key: "", subtotalPaise: null, error: "" });

  useEffect(() => {
    if (subtotalPaise !== undefined || lines.length === 0) return;
    const controller = new AbortController();

    async function resolveSubtotal() {
      try {
        const amounts = await Promise.all(
          lines.map(async (line) => {
            const fallback =
              (line.productSlug && getProductBySlug(line.productSlug)) ||
              sampleProducts.find((product) => product.id === line.productId);
            const slug = line.productSlug ?? fallback?.slug;
            if (!slug) {
              throw new Error("Could not identify an item to estimate shipping.");
            }

            const response = await fetchWithRetry(
              `/api/products/${encodeURIComponent(slug)}`,
              { cache: "no-store", signal: controller.signal },
            );
            if (response.status === 503 && fallback) {
              return fallback.pricePaise * line.quantity;
            }
            const body: unknown = await response.json().catch(() => null);
            if (!response.ok) {
              throw new Error(
                extractErrorMessage(body, "Could not load current item prices."),
              );
            }
            if (!isProductPriceResponse(body)) {
              throw new Error("The current product price response was invalid.");
            }
            return body.product.pricePaise * line.quantity;
          }),
        );

        if (!controller.signal.aborted) {
          setResolution({
            key: lineKey,
            subtotalPaise: amounts.reduce((sum, amount) => sum + amount, 0),
            error: "",
          });
        }
      } catch (reason) {
        if (controller.signal.aborted) return;
        setResolution({
          key: lineKey,
          subtotalPaise: null,
          error:
            reason instanceof Error
              ? reason.message
              : "Could not estimate shipping progress.",
        });
      }
    }

    void resolveSubtotal();
    return () => controller.abort();
  }, [lineKey, lines, subtotalPaise]);

  const currentSubtotal =
    subtotalPaise ??
    (resolution.key === lineKey ? resolution.subtotalPaise : null);
  if (currentSubtotal === null) {
    return resolution.key === lineKey && resolution.error ? (
      <p className="shipping-progress__error" role="status">
        Shipping progress unavailable: {resolution.error}
      </p>
    ) : (
      <p className="shipping-progress__loading" role="status">
        Checking current prices for delivery progress…
      </p>
    );
  }

  const threshold = SAMPLE_SHIPPING_POLICY.freeShippingThresholdPaise;
  const remaining = Math.max(0, threshold - currentSubtotal);
  const percentage = Math.min(100, (currentSubtotal / threshold) * 100);

  return (
    <section
      aria-label="Sample free-delivery progress"
      className="shipping-progress"
    >
      <p aria-live="polite" className="shipping-progress__message">
        {remaining > 0
          ? `Add ${formatPrice(remaining)} more to reach sample free delivery.`
          : "You’ve reached the sample free-delivery threshold."}
      </p>
      <div
        aria-label={`${Math.round(percentage)}% of sample free-delivery threshold`}
        aria-valuemax={100}
        aria-valuemin={0}
        aria-valuenow={Math.round(percentage)}
        className="shipping-progress__track"
        role="progressbar"
      >
        <span
          className="shipping-progress__fill"
          style={{ width: `${percentage}%` }}
        />
      </div>
      <p className="shipping-progress__disclaimer">
        Sample policy: free delivery from{" "}
        {formatPrice(SAMPLE_SHIPPING_POLICY.freeShippingThresholdPaise)}.
        Actual shipping is confirmed at checkout.
      </p>
    </section>
  );
}
