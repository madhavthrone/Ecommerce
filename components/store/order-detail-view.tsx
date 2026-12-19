"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { extractErrorMessage, fetchWithRetry } from "@/lib/fetch-client";
import {
  loadRazorpay,
  type RazorpayPaymentFailure,
  type RazorpayResult,
} from "@/lib/razorpay-client";
import { formatPrice } from "@/lib/store-data";
import { StoreImage } from "@/components/store/store-image";
import { OrderStatusBeads } from "@/components/store/order-status-beads";
import { DAMAGE_RETURN_REASONS } from "@/lib/return-policy";
import { whatsappChatUrl } from "@/lib/store-social-links";

type OrderItem = {
  productName: string;
  productSku: string;
  productSlug: string;
  imageUrl: string;
  unitPricePaise: number;
  quantity: number;
  lineTotalPaise: number;
  lineDiscountPaise: number;
  taxRatePercent: number;
  taxableValuePaise: number;
  gstPaise: number;
  hsnCode: string;
};

type OrderDetail = {
  publicReference: string;
  status: string;
  paymentStatus: string;
  paymentProvider: string;
  codAdvancePaise: number;
  advancePaid: boolean;
  trackingUrl: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  subtotalPaise: number;
  discountPaise: number;
  couponCode: string | null;
  couponPercent: number | null;
  shippingPaise: number;
  totalPaise: number;
  createdAt: string;
  updatedAt: string;
  fulfilledAt: string | null;
  inventoryExpiresAt: string;
  canRetryPayment: boolean;
  canRequestReturn: boolean;
  items: OrderItem[];
  serviceRequests: {
    id: string;
    kind: string;
    status: string;
    reason: string;
    message: string;
    createdAt: string;
  }[];
};

const cancellationReasons = [
  "Ordered by mistake",
  "Changed my mind",
  "Wrong item received",
  "Item arrived damaged",
  "Quality issue",
  "Other",
];

export function OrderDetailView({ reference }: { reference: string }) {
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [paymentMessage, setPaymentMessage] = useState("");
  const [requestBusy, setRequestBusy] = useState(false);
  const [requestMessage, setRequestMessage] = useState("");
  const [requestError, setRequestError] = useState("");
  const includedGstPaise =
    order?.items.reduce((total, item) => total + item.gstPaise, 0) ?? 0;
  const taxableValuePaise =
    order?.items.reduce((total, item) => total + item.taxableValuePaise, 0) ?? 0;

  useEffect(() => {
    const controller = new AbortController();
    async function loadOrder() {
      try {
        const response = await fetchWithRetry(
          `/api/orders/${encodeURIComponent(reference)}`,
          { signal: controller.signal, cache: "no-store" },
        );
        const body: unknown = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(
            extractErrorMessage(body, "Could not load this order."),
          );
        }
        if (
          typeof body !== "object" ||
          body === null ||
          !("order" in body) ||
          typeof body.order !== "object" ||
          body.order === null
        ) {
          throw new Error("The order response was not valid.");
        }
        setOrder(body.order as OrderDetail);
        setError("");
      } catch (reason) {
        if (controller.signal.aborted) return;
        setError(
          reason instanceof Error
            ? reason.message
            : "Could not load this order.",
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadOrder();
    return () => controller.abort();
  }, [attempt, reference]);

  async function payNow() {
    if (!order || paymentBusy) return;
    setPaymentBusy(true);
    setPaymentMessage("");
    setError("");
    try {
      const response = await fetchWithRetry(
        `/api/orders/${encodeURIComponent(reference)}/payment`,
        { method: "POST" },
        { retries: 0 },
      );
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(extractErrorMessage(body, "Could not start payment."));
      }
      if (
        typeof body !== "object" ||
        body === null ||
        !("keyId" in body) ||
        typeof body.keyId !== "string" ||
        !("providerOrderId" in body) ||
        typeof body.providerOrderId !== "string" ||
        !("amountPaise" in body) ||
        typeof body.amountPaise !== "number" ||
        !("currency" in body) ||
        typeof body.currency !== "string"
      ) {
        throw new Error("The payment setup response was invalid.");
      }

      const Razorpay = await loadRazorpay();
      const checkout = new Razorpay({
        key: body.keyId,
        amount: body.amountPaise,
        currency: body.currency,
        name: "Tulsimalas",
        description: `Order ${order.publicReference}`,
        order_id: body.providerOrderId,
        prefill: {
          name: order.customerName,
          email: order.customerEmail,
          contact: order.customerPhone,
        },
        handler: async (result: RazorpayResult) => {
          try {
            const verification = await fetchWithRetry(
              `/api/orders/${encodeURIComponent(reference)}/verify`,
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(result),
              },
              { retries: 0 },
            );
            const verificationBody: unknown = await verification
              .json()
              .catch(() => null);
            if (!verification.ok) {
              throw new Error(
                extractErrorMessage(
                  verificationBody,
                  "Payment could not be verified.",
                ),
              );
            }
            const resultBody = verificationBody as { paymentStatus?: string; status?: string };
            if (resultBody.status === "payment_review") {
              setPaymentMessage("Payment received for review. Please do not pay again.");
              setAttempt((current) => current + 1);
              return;
            }
            if (resultBody.paymentStatus !== "paid" && resultBody.paymentStatus !== "cod_due") {
              throw new Error(
                "Payment is not confirmed yet. Refresh your order status shortly.",
              );
            }
            setPaymentMessage("Payment confirmed.");
            setAttempt((current) => current + 1);
          } catch (reason) {
            setError(
              reason instanceof Error
                ? reason.message
                : "Payment could not be verified. Your order is not marked paid.",
            );
          } finally {
            setPaymentBusy(false);
          }
        },
        modal: {
          ondismiss: () => {
            setPaymentBusy(false);
            setPaymentMessage(
              "Payment was not completed. You can try again before the reservation expires.",
            );
          },
        },
      });
      checkout.on("payment.failed", (failure: RazorpayPaymentFailure) => {
        setPaymentBusy(false);
        setError(
          failure.error?.description ||
            failure.error?.reason ||
            "Razorpay could not complete the payment. You can try again.",
        );
      });
      checkout.open();
    } catch (reason) {
      setPaymentBusy(false);
      setError(
        reason instanceof Error ? reason.message : "Could not start payment.",
      );
    }
  }

  async function submitServiceRequest(
    kind: "cancellation" | "return",
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    if (!order || requestBusy) return;
    setRequestBusy(true);
    setRequestError("");
    setRequestMessage("");
    const formData = new FormData(event.currentTarget);
    try {
      const response = await fetchWithRetry(
        `/api/orders/${encodeURIComponent(reference)}/requests`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind,
            reason: formData.get("reason"),
            message: formData.get("message"),
          }),
        },
        { retries: 0 },
      );
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          extractErrorMessage(body, "Could not submit your request."),
        );
      }
      setRequestMessage(
        kind === "cancellation"
          ? order.status === "pending_payment"
            ? "Unpaid order cancelled; its item reservation has been released."
            : "Cancellation request sent for store review."
          : "Return request sent for store review.",
      );
      setAttempt((current) => current + 1);
    } catch (reason) {
      setRequestError(
        reason instanceof Error
          ? reason.message
          : "Could not submit your request.",
      );
    } finally {
      setRequestBusy(false);
    }
  }

  return (
    <main className="page-shell min-h-[60vh] py-12 md:py-20">
      <Link
        className="text-xs text-store-muted underline underline-offset-4"
        href="/profile"
      >
        Back to your account
      </Link>
      <p className="section-kicker mt-8">Order status</p>
      <h1 className="mt-3 text-3xl font-medium tracking-[-0.05em] md:text-5xl">
        Track your order
      </h1>
      {loading ? (
        <p className="mt-6 text-sm text-store-muted" role="status">
          Loading order details…
        </p>
      ) : error ? (
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <p className="account-message" role="alert">
            {error}
          </p>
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
      ) : order ? (
        <section className="order-detail-card" aria-label="Order details">
          <div className="order-detail-card__summary">
            <div>
              <p className="text-xs text-store-muted">Reference</p>
              <p className="mt-1 break-all text-sm font-medium">
                {order.publicReference}
              </p>
            </div>
            <div>
              <p className="text-xs text-store-muted">Order status</p>
              <p className="mt-1 text-sm font-medium">
                {order.status.replaceAll("_", " ")}
              </p>
            </div>
            <div>
              <p className="text-xs text-store-muted">Payment method</p>
              <p className="mt-1 text-sm font-medium">
                {order.paymentProvider === "cash_on_delivery"
                  ? "Cash on delivery"
                  : "Razorpay"}
              </p>
            </div>
            <div>
              <p className="text-xs text-store-muted">Payment status</p>
              <p className="mt-1 text-sm font-medium">
                {order.paymentStatus.replaceAll("_", " ")}
              </p>
            </div>
          </div>
          <OrderStatusBeads status={order.status} />
          {order.trackingUrl ? (
            <section
              aria-label="Shipment tracking"
              className="order-tracking-panel"
            >
              <div>
                <h2>Shipment tracking</h2>
                <p>Use the carrier link for the latest delivery updates.</p>
              </div>
              <a
                className="admin-primary-action"
                href={order.trackingUrl}
                rel="noreferrer"
                target="_blank"
              >
                Track shipment <span aria-hidden="true">↗</span>
              </a>
            </section>
          ) : (
            <p className="order-tracking-pending">
              A tracking link will appear here once it has been added.
            </p>
          )}
          <p className="mt-4 text-xs text-store-muted">
            Placed on{" "}
            {new Date(order.createdAt).toLocaleString("en-IN", {
              dateStyle: "medium",
              timeStyle: "short",
              timeZone: "Asia/Kolkata",
            })}
          </p>
          <h2 className="mt-8 text-lg font-medium">Order bill</h2>
          <ul aria-label="Order bill items" className="order-detail-card__items">
            {order.items.map((item, index) => (
              <li key={`${item.productSku}-${index}`}>
                <StoreImage
                  alt={item.productName}
                  className="order-item-thumbnail"
                  height={64}
                  src={item.imageUrl || "/products/bead-object.svg"}
                  width={64}
                />
                <div className="order-detail-card__item-copy">
                  {item.productSlug ? (
                    <Link href={`/product/${encodeURIComponent(item.productSlug)}`}>
                      {item.productName}
                    </Link>
                  ) : <span>{item.productName}</span>}
                  <span>
                    {item.quantity} × {formatPrice(item.unitPricePaise)}
                    {item.unitPricePaise === 0 && order.couponCode ? " · Free gift" : ""}
                  </span>
                  {item.lineTotalPaise > 0 ? (
                    <small>
                      {item.hsnCode ? `HSN ${item.hsnCode} · ` : ""}
                      Taxable {formatPrice(item.taxableValuePaise)} · GST ({item.taxRatePercent}%): {formatPrice(item.gstPaise)}
                      {item.lineDiscountPaise ? ` · Discount ${formatPrice(item.lineDiscountPaise)}` : ""}
                    </small>
                  ) : null}
                </div>
                <strong>{item.unitPricePaise === 0 && order.couponCode ? "Free" : formatPrice(item.lineTotalPaise)}</strong>
              </li>
            ))}
          </ul>
          <div className="order-detail-card__totals">
            <p>
              <span>Subtotal</span>
              <strong>{formatPrice(order.subtotalPaise)}</strong>
            </p>
            {order.discountPaise > 0 ? <p><span>{order.couponCode} ({order.couponPercent}% off)</span><strong>−{formatPrice(order.discountPaise)}</strong></p> : order.couponCode ? <p><span>{order.couponCode} · Free gift</span><strong>Applied</strong></p> : null}
            <p>
              <span>Shipping</span>
              <strong>{formatPrice(order.shippingPaise)}</strong>
            </p>
            <p>
              <span>Taxable value · GST included</span>
              <strong>{formatPrice(taxableValuePaise)} · {formatPrice(includedGstPaise)}</strong>
            </p>
            <p>
              <span>Total</span>
              <strong>{formatPrice(order.totalPaise)}</strong>
            </p>
            {order.advancePaid ? <p><span>Paid online</span><strong>{formatPrice(order.codAdvancePaise)}</strong></p> : null}
            {order.codAdvancePaise > 0 && (order.canRetryPayment || order.paymentStatus === "cod_due") ? (
              <p><span>Due on delivery</span><strong>{formatPrice(order.totalPaise - order.codAdvancePaise)}</strong></p>
            ) : null}
          </div>
          {paymentMessage ? (
            <p className="admin-help" role="status">
              {paymentMessage}
            </p>
          ) : null}
          {error ? (
            <p className="account-message" role="alert">
              {error}
            </p>
          ) : null}
          {order.status === "pending_payment" &&
          order.paymentStatus === "pending" &&
          order.canRetryPayment ? (
            <div className="order-detail-card__actions">
              <button
                className="admin-primary-action"
                disabled={paymentBusy}
                onClick={() => void payNow()}
                type="button"
              >
                {paymentBusy ? "Opening secure checkout…" : order.codAdvancePaise ? "Pay " + formatPrice(order.codAdvancePaise) + " advance" : "Pay now"}
              </button>
              <p className="admin-help">
                Complete payment before{" "}
                {new Date(order.inventoryExpiresAt).toLocaleTimeString(
                  "en-IN",
                  {
                    hour: "numeric",
                    minute: "2-digit",
                    timeZone: "Asia/Kolkata",
                  },
                )}{" "}
                to keep the items reserved.
              </p>
            </div>
          ) : null}
          {requestMessage ? (
            <p className="admin-help" role="status">
              {requestMessage}
            </p>
          ) : null}
          {requestError ? (
            <p className="account-message" role="alert">
              {requestError}
            </p>
          ) : null}
          {order.serviceRequests.length ? (
            <div className="order-service-requests">
              <h2>Order requests</h2>
              {order.serviceRequests.map((item) => (
                <article key={item.id}>
                  <strong>
                    {item.kind === "return" ? "Return" : "Cancellation"} ·{" "}
                    {item.status}
                  </strong>
                  <p>Reason: {item.reason}</p>
                  {item.message ? <p>Message: {item.message}</p> : null}
                </article>
              ))}
            </div>
          ) : null}
          {!order.serviceRequests.some(
            (item) =>
              item.kind === "cancellation" &&
              ["pending", "approved"].includes(item.status),
          ) &&
          ["pending_payment", "paid", "confirmed"].includes(order.status) ? (
            <form
              className="order-service-request-form"
              onSubmit={(event) =>
                void submitServiceRequest("cancellation", event)
              }
            >
              <h2>Request cancellation</h2>
              <p>
                Requests for paid or COD orders are reviewed by the store.
                Unpaid online orders are cancelled immediately.
              </p>
              <label className="account-field">
                <span>Reason</span>
                <select className="account-input" name="reason" required>
                  <option value="">Choose a reason</option>
                  {cancellationReasons.map((reason) => (
                    <option key={reason} value={reason}>
                      {reason}
                    </option>
                  ))}
                </select>
              </label>
              <label className="account-field">
                <span>Additional details or question (optional)</span>
                <textarea
                  className="account-input"
                  maxLength={1000}
                  name="message"
                  rows={3}
                />
              </label>
              <button
                className="admin-secondary-action"
                disabled={requestBusy}
                type="submit"
              >
                {requestBusy
                  ? "Sending request…"
                  : "Submit cancellation request"}
              </button>
            </form>
          ) : null}
          {order.canRequestReturn &&
          !order.serviceRequests.some(
            (item) =>
              item.kind === "return" &&
              ["pending", "approved"].includes(item.status),
          ) ? (
            <form
              className="order-service-request-form"
              onSubmit={(event) => void submitServiceRequest("return", event)}
            >
              <h2>Request a return</h2>
              <p>
                Returns are only accepted for damaged or defective items.
                Submit this request within 72 hours of delivery and send an
                unboxing video through{" "}
                {whatsappChatUrl ? (
                  <a
                    className="font-medium text-store-accent underline underline-offset-2"
                    href={whatsappChatUrl}
                    rel="noreferrer"
                    target="_blank"
                  >
                    WhatsApp
                  </a>
                ) : (
                  "WhatsApp (contact option currently unavailable)"
                )}
                . The store covers return shipping for approved claims; an
                approved claim may receive a refund or replacement after
                review. Refunds take 7–15 working days after initiation.
              </p>
              <label className="account-field">
                <span>Damage or defect</span>
                <select className="account-input" name="reason" required>
                  <option value="">Choose an issue</option>
                  {DAMAGE_RETURN_REASONS.map((reason) => (
                    <option key={reason} value={reason}>
                      {reason}
                    </option>
                  ))}
                </select>
              </label>
              <label className="account-field">
                <span>Additional details or question (optional)</span>
                <textarea
                  className="account-input"
                  maxLength={1000}
                  name="message"
                  rows={3}
                />
              </label>
              <button
                className="admin-secondary-action"
                disabled={requestBusy}
                type="submit"
              >
                {requestBusy ? "Sending request…" : "Submit return request"}
              </button>
            </form>
          ) : null}
        </section>
      ) : null}
    </main>
  );
}
