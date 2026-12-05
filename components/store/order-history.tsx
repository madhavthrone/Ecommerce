"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { extractErrorMessage, fetchWithRetry } from "@/lib/fetch-client";
import { formatPrice } from "@/lib/store-data";
import { StoreImage } from "@/components/store/store-image";

type OrderSummary = {
  publicReference: string;
  status: string;
  paymentStatus: string;
  totalPaise: number;
  createdAt: string;
  items: {
    productName: string;
    imageUrl: string;
  }[];
};

function readableStatus(value: string) {
  return value.replaceAll("_", " ");
}

export function OrderHistory() {
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function loadOrders() {
      try {
        const response = await fetchWithRetry("/api/orders", {
          signal: controller.signal,
          cache: "no-store",
        });
        const body: unknown = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(
            extractErrorMessage(body, "Could not load your order history."),
          );
        }
        if (
          typeof body !== "object" ||
          body === null ||
          !("orders" in body) ||
          !Array.isArray(body.orders)
        ) {
          throw new Error("The order history response was not valid.");
        }
        setOrders(body.orders as OrderSummary[]);
        setError("");
      } catch (reason) {
        if (controller.signal.aborted) return;
        setError(
          reason instanceof Error
            ? reason.message
            : "Could not load your order history.",
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadOrders();
    return () => controller.abort();
  }, [attempt]);

  return (
    <section className="order-history" aria-labelledby="order-history-title">
      <div className="order-history__heading">
        <div>
          <p className="section-kicker">Your purchases</p>
          <h2 id="order-history-title">Order history</h2>
        </div>
      </div>
      {loading ? (
        <p className="text-sm text-store-muted" role="status">
          Loading your orders…
        </p>
      ) : error ? (
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <p className="account-message" role="alert">{error}</p>
          <button
            className="admin-text-link"
            onClick={() => {
              setLoading(true);
              setError("");
              setAttempt((current) => current + 1);
            }}
            type="button"
          >
            Try again
          </button>
        </div>
      ) : orders.length ? (
        <ul className="order-history__list">
          {orders.map((order) => (
            <li className="order-history__item" key={order.publicReference}>
              <div>
                <p className="text-sm font-medium">
                  Order {order.publicReference.slice(0, 8).toUpperCase()}
                </p>
                <p className="mt-1 text-xs text-store-muted">
                  {new Date(order.createdAt).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                  {" · "}
                  {readableStatus(order.status)}
                </p>
                {order.items.length ? (
                  <div
                    aria-label={`Product images from this order, ${order.items.length} items`}
                    className="order-history__products"
                  >
                    {order.items.slice(0, 3).map((item, index) => (
                      <StoreImage
                        alt={item.productName}
                        className="order-item-thumbnail"
                        height={44}
                        key={`${item.productName}-${index}`}
                        src={item.imageUrl || "/products/bead-object.svg"}
                        width={44}
                      />
                    ))}
                    {order.items.length > 3 ? (
                      <span className="order-history__more">
                        +{order.items.length - 3}
                      </span>
                    ) : null}
                  </div>
                ) : null}
              </div>
              <div className="text-right">
                <p className="text-sm font-medium">{formatPrice(order.totalPaise)}</p>
                <Link
                  className="mt-1 inline-block text-xs text-store-muted underline underline-offset-4"
                  href={`/orders/${encodeURIComponent(order.publicReference)}`}
                >
                  View status
                </Link>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm leading-6 text-store-muted">
          No orders have been placed from this account.
        </p>
      )}
      <p className="mt-4 text-xs leading-5 text-store-muted">
        Order status reflects the information currently recorded. Carrier
        tracking is not connected.
      </p>
    </section>
  );
}
