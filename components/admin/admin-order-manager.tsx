"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  AdminPagination,
  type AdminPageSize,
} from "@/components/admin/admin-pagination";
import { StoreImage } from "@/components/store/store-image";
import { extractErrorMessage, fetchWithRetry } from "@/lib/fetch-client";
import { formatPrice } from "@/lib/store-data";

type AdminOrder = {
  publicReference: string;
  isDeleted: boolean;
  deletedAt: string | null;
  status: string;
  paymentStatus: string;
  paymentProvider: string;
  codAdvancePaise: number;
  razorpayPaymentId: string | null;
  trackingUrl: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  region: string;
  postalCode: string;
  country: string;
  subtotalPaise: number;
  discountPaise: number;
  couponCode: string | null;
  couponPercent: number | null;
  shippingPaise: number;
  totalPaise: number;
  createdAt: string;
  items: {
    productName: string;
    productSku: string;
    imageUrl: string;
    quantity: number;
    unitPricePaise: number;
    lineDiscountPaise: number;
    taxRatePercent: number;
    taxableValuePaise: number;
    gstPaise: number;
    hsnCode: string;
  }[];
};

type OrderFilter = "all" | "attention" | "processing" | "completed" | "cancelled" | "trash";

const filters: { id: OrderFilter; label: string }[] = [
  { id: "all", label: "All orders" },
  { id: "attention", label: "Needs attention" },
  { id: "processing", label: "Processing" },
  { id: "completed", label: "Completed" },
  { id: "cancelled", label: "Cancelled" },
  { id: "trash", label: "Trash" },
];

function getNextAction(order: AdminOrder) {
  if (order.status === "paid" || order.status === "confirmed") {
    return { status: "processing", label: "Start fulfilment" };
  }
  if (order.status === "processing") return { status: "fulfilled", label: "Mark delivered" };
  if (
    order.status === "fulfilled" &&
    order.paymentProvider === "cash_on_delivery" &&
    order.paymentStatus === "cod_due"
  ) {
    return { status: "cash_collected", label: `Confirm ${formatPrice(order.totalPaise - order.codAdvancePaise)} collected` };
  }
  return null;
}

function formatStatus(status: string) {
  return status.replaceAll("_", " ");
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function matchesFilter(order: AdminOrder, filter: OrderFilter) {
  if (filter === "trash") return order.isDeleted;
  if (order.isDeleted) return false;
  if (filter === "attention") {
    return ["paid", "confirmed", "processing", "payment_review"].includes(
      order.status,
    );
  }
  if (filter === "processing") {
    return ["paid", "confirmed", "processing"].includes(order.status);
  }
  if (filter === "completed") return order.status === "fulfilled";
  if (filter === "cancelled") {
    return order.status === "cancelled" || order.status === "expired";
  }
  return true;
}

function orderSearchText(order: AdminOrder) {
  return [
    order.publicReference,
    order.customerName,
    order.customerEmail,
    order.customerPhone,
    order.status,
    order.paymentStatus,
    order.paymentProvider,
    ...order.items.flatMap((item) => [item.productName, item.productSku]),
  ].join(" ").toLocaleLowerCase();
}

export function AdminOrderManager() {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyReference, setBusyReference] = useState("");
  const [refreshToken, setRefreshToken] = useState(0);
  const [filter, setFilter] = useState<OrderFilter>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<AdminPageSize>(25);
  const updatingRef = useRef(false);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchOrders() {
      try {
        const response = await fetchWithRetry(
          `/api/admin/orders${filter === "trash" ? "?trash=true" : ""}`,
          {
          cache: "no-store",
          signal: controller.signal,
          },
        );
        const body: unknown = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(extractErrorMessage(body, "Could not load orders."));
        }
        if (
          typeof body !== "object" ||
          body === null ||
          !("orders" in body) ||
          !Array.isArray(body.orders)
        ) {
          throw new Error("Order response was not valid.");
        }
        setOrders(body.orders as AdminOrder[]);
        setError("");
      } catch (reason) {
        if (controller.signal.aborted) return;
        setError(reason instanceof Error ? reason.message : "Could not load orders.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void fetchOrders();
    return () => controller.abort();
  }, [filter, refreshToken]);

  const filteredOrders = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return orders.filter(
      (order) => matchesFilter(order, filter) && (!query || orderSearchText(order).includes(query)),
    );
  }, [filter, orders, search]);
  const pageCount = Math.max(1, Math.ceil(filteredOrders.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pagedOrders = filteredOrders.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  const attentionCount = orders.filter((order) => matchesFilter(order, "attention")).length;
  const processingCount = orders.filter((order) => matchesFilter(order, "processing")).length;
  const capturedTotal = orders.reduce(
    (total, order) => total + (order.paymentStatus === "paid" ? order.totalPaise : order.paymentStatus === "cod_due" ? order.codAdvancePaise : 0),
    0,
  );

  async function updateOrder(reference: string, status: string) {
    if (updatingRef.current) return;
    if (
      status === "cancelled" &&
      !window.confirm("Cancel this unpaid order and return its reserved stock?")
    ) {
      return;
    }
    if (
      status === "cash_collected" &&
      !window.confirm("Confirm that cash was collected for this COD order?")
    ) {
      return;
    }

    updatingRef.current = true;
    setBusyReference(reference);
    setError("");
    try {
      const response = await fetchWithRetry(
        `/api/admin/orders/${encodeURIComponent(reference)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        },
        { retries: 0 },
      );
      if (!response.ok) {
        const body: unknown = await response.json().catch(() => null);
        throw new Error(extractErrorMessage(body, "Could not update order status."));
      }
      setRefreshToken((token) => token + 1);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not update order status.",
      );
    } finally {
      updatingRef.current = false;
      setBusyReference("");
    }
  }

  async function updateTrackingUrl(
    reference: string,
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    if (updatingRef.current) return;
    const formData = new FormData(event.currentTarget);
    const trackingUrl = formData.get("trackingUrl");
    if (typeof trackingUrl !== "string") {
      setError("Enter a valid HTTPS tracking URL.");
      return;
    }

    updatingRef.current = true;
    setBusyReference(reference);
    setError("");
    try {
      const response = await fetchWithRetry(
        `/api/admin/orders/${encodeURIComponent(reference)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ trackingUrl }),
        },
        { retries: 0 },
      );
      if (!response.ok) {
        const body: unknown = await response.json().catch(() => null);
        throw new Error(extractErrorMessage(body, "Could not update tracking link."));
      }
      setRefreshToken((token) => token + 1);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not update tracking link.",
      );
    } finally {
      updatingRef.current = false;
      setBusyReference("");
    }
  }

  async function updateTrashState(order: AdminOrder, deleted: boolean) {
    if (updatingRef.current) return;
    if (
      deleted &&
      !window.confirm(
        "Move this order to Trash? It will be permanently removed after 30 days.",
      )
    ) {
      return;
    }
    updatingRef.current = true;
    setBusyReference(order.publicReference);
    setError("");
    try {
      const response = await fetchWithRetry(
        `/api/admin/orders/${encodeURIComponent(order.publicReference)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ deleted }),
        },
        { retries: 0 },
      );
      if (!response.ok) {
        const body: unknown = await response.json().catch(() => null);
        throw new Error(extractErrorMessage(body, "Could not update trash state."));
      }
      setRefreshToken((token) => token + 1);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update trash state.");
    } finally {
      updatingRef.current = false;
      setBusyReference("");
    }
  }

  async function updateRefundStatus(
    order: AdminOrder,
    refundStatus: "refund_pending" | "refunded",
  ) {
    if (updatingRef.current) return;
    const confirmed =
      refundStatus === "refunded"
        ? window.confirm(
            "Mark this order refund as completed? Do not confirm until the funds were actually returned.",
          )
        : window.confirm("Mark this order refund as pending?");
    if (!confirmed) return;

    updatingRef.current = true;
    setBusyReference(order.publicReference);
    setError("");
    try {
      const response = await fetchWithRetry(
        `/api/admin/orders/${encodeURIComponent(order.publicReference)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refundStatus }),
        },
        { retries: 0 },
      );
      if (!response.ok) {
        const body: unknown = await response.json().catch(() => null);
        throw new Error(
          extractErrorMessage(body, "Could not update refund status."),
        );
      }
      setRefreshToken((token) => token + 1);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not update refund status.",
      );
    } finally {
      updatingRef.current = false;
      setBusyReference("");
    }
  }

  return (
    <div className="admin-page admin-orders-page">
      <header className="admin-page-header">
        <div>
          <p className="section-kicker">Store operations</p>
          <h1>Orders</h1>
          <p>Review recent purchases, payment status, and fulfilment progress.</p>
        </div>
        <button
          className="admin-secondary-action"
          disabled={loading}
          onClick={() => {
            setLoading(true);
            setError("");
            setRefreshToken((token) => token + 1);
          }}
          type="button"
        >
          {loading ? "Refreshing…" : "Refresh orders"}
        </button>
      </header>

      {error ? (
        <div className="admin-order-alert" role="alert">
          <span>{error}</span>
          <button
            className="admin-secondary-action"
            disabled={loading}
            onClick={() => {
              setLoading(true);
              setRefreshToken((token) => token + 1);
            }}
            type="button"
          >
            Try again
          </button>
        </div>
      ) : null}

      <div aria-label="Filter orders" className="admin-order-filters" role="group">
        {filters.map((option) => (
          <button
            aria-pressed={filter === option.id}
            className={filter === option.id ? "is-selected" : ""}
            key={option.id}
            onClick={() => {
              if (filter === option.id) return;
              setLoading(true);
              setError("");
              setFilter(option.id);
              setPage(1);
            }}
            type="button"
          >
            {option.label}
            {option.id === "attention" && attentionCount > 0 ? (
              <span>{attentionCount}</span>
            ) : null}
          </button>
        ))}
      </div>

      {!loading && !error && orders.length ? (
        <>
          <section aria-label="Order summary" className="admin-order-metrics">
            <article className="admin-order-metric">
              <span>Recent orders</span>
              <strong>{orders.length}</strong>
              <small>Latest orders loaded</small>
            </article>
            <article className="admin-order-metric">
              <span>Needs attention</span>
              <strong>{attentionCount}</strong>
              <small>Payment pending or review</small>
            </article>
            <article className="admin-order-metric">
              <span>In fulfilment</span>
              <strong>{processingCount}</strong>
              <small>Paid or processing</small>
            </article>
            <article className="admin-order-metric">
              <span>Captured payments</span>
              <strong>{formatPrice(capturedTotal)}</strong>
              <small>Confirmed payment records</small>
            </article>
          </section>

          <section aria-label="Order list" className="admin-panel admin-order-panel">
            <div className="admin-order-toolbar">
              <label className="account-field">
                <span>Search orders</span>
                <input
                  className="account-input"
                  onChange={(event) => {
                    setSearch(event.currentTarget.value);
                    setPage(1);
                  }}
                  placeholder="Order ID, customer, email, or product"
                  type="search"
                  value={search}
                />
              </label>
              <span className="admin-order-result-count" aria-live="polite">
                {filteredOrders.length} {filteredOrders.length === 1 ? "order" : "orders"}
              </span>
            </div>
            <AdminPagination
              itemLabel="orders"
              onPageChange={setPage}
              onPageSizeChange={(nextPageSize) => {
                setPageSize(nextPageSize);
                setPage(1);
              }}
              page={currentPage}
              pageSize={pageSize}
              placement="summary"
              total={filteredOrders.length}
            />
            {filteredOrders.length ? (
              <ol className="admin-order-list">
                {pagedOrders.map((order) => {
                  const action = getNextAction(order);
                  const itemCount = order.items.reduce((count, item) => count + item.quantity, 0);
                  const totalGstPaise = order.items.reduce((total, item) => total + item.gstPaise, 0);
                  return (
                    <li className="admin-order-card" key={order.publicReference}>
                      <article>
                        <div className="admin-order-card__heading">
                          <div className="admin-order-card__identity">
                            <span className="admin-order-date">{formatDate(order.createdAt)}</span>
                            <h2 className="admin-order-reference">{order.publicReference}</h2>
                            <span className="admin-order-customer">{order.customerName}</span>
                          </div>
                          <div className="admin-order-card__summary">
                            <span className={`admin-order-badge admin-order-badge--${order.status}`}>
                              {formatStatus(order.status)}
                            </span>
                            <span className={`admin-order-payment admin-order-payment--${order.paymentStatus}`}>
                              Payment · {formatStatus(order.paymentStatus)}
                            </span>
                            <span className="admin-order-payment">
                              Method · {order.paymentProvider === "cash_on_delivery" ? "Cash on delivery" : "Razorpay"}
                            </span>
                            <strong>{formatPrice(order.totalPaise)}</strong>
                            {order.codAdvancePaise > 0 && order.razorpayPaymentId ? (
                              <span>Paid online {formatPrice(order.codAdvancePaise)}
                                {order.paymentStatus === "cod_due" ? " · Collect " + formatPrice(order.totalPaise - order.codAdvancePaise) : ""}
                              </span>
                            ) : null}
                          </div>
                        </div>
                        {order.isDeleted ? (
                          <div className="admin-order-card__trash-actions">
                            <span>
                              Deleted {order.deletedAt ? formatDate(order.deletedAt) : ""}
                              {" · permanently removes after 30 days"}
                            </span>
                            <button
                              className="admin-row-action"
                              disabled={busyReference === order.publicReference}
                              onClick={() => void updateTrashState(order, false)}
                              type="button"
                            >
                              Restore order
                            </button>
                          </div>
                        ) : (
                          <div className="admin-order-card__refund-actions">
                            {["paid", "confirmed", "processing", "fulfilled", "cancelled", "expired"].includes(order.status) &&
                            !["refunded", "refund_pending"].includes(order.paymentStatus) ? (
                              <button
                                className="admin-row-action"
                                disabled={busyReference === order.publicReference}
                                onClick={() => void updateRefundStatus(order, "refund_pending")}
                                type="button"
                              >
                                Mark refund pending
                              </button>
                            ) : null}
                            {order.paymentStatus === "refund_pending" ? (
                              <button
                                className="admin-row-action"
                                disabled={busyReference === order.publicReference}
                                onClick={() => void updateRefundStatus(order, "refunded")}
                                type="button"
                              >
                                Mark refunded
                              </button>
                            ) : null}
                            {order.paymentStatus === "refunded" ? (
                              <span className="admin-order-refund-status">Refund completed</span>
                            ) : null}
                            <button
                              className="admin-order-trash-action"
                              disabled={busyReference === order.publicReference}
                              onClick={() => void updateTrashState(order, true)}
                              type="button"
                            >
                              Move to trash
                            </button>
                          </div>
                        )}
                        <div className="admin-order-card__footer">
                          <span>{itemCount} {itemCount === 1 ? "item" : "items"}</span>
                          <details className="admin-order-details">
                            <summary>Order details</summary>
                            <div className="admin-order-details__content">
                              <form
                                className="admin-order-tracking-form"
                                onSubmit={(event) =>
                                  void updateTrackingUrl(order.publicReference, event)
                                }
                              >
                                <label className="account-field">
                                  <span>Shipment tracking URL</span>
                                  <input
                                    autoComplete="url"
                                    className="account-input"
                                    maxLength={2048}
                                    name="trackingUrl"
                                    placeholder="https://carrier.example/track/..."
                                    type="url"
                                    defaultValue={order.trackingUrl ?? ""}
                                  />
                                </label>
                                <div className="admin-order-tracking-form__actions">
                                  <button
                                    className="admin-row-action"
                                    disabled={busyReference === order.publicReference}
                                    type="submit"
                                  >
                                    {busyReference === order.publicReference
                                      ? "Saving…"
                                      : order.trackingUrl
                                        ? "Save tracking link"
                                        : "Add tracking link"}
                                  </button>
                                  {order.trackingUrl ? (
                                    <a
                                      href={order.trackingUrl}
                                      rel="noreferrer"
                                      target="_blank"
                                    >
                                      Open current link
                                    </a>
                                  ) : null}
                                </div>
                                <p className="admin-help">
                                  Enter an HTTPS URL. Leave it empty to remove the link.
                                </p>
                              </form>
                              <div className="admin-order-contact">
                                <span>
                                  <strong>Contact</strong>
                                  <a href={`mailto:${encodeURIComponent(order.customerEmail)}`}>
                                    {order.customerEmail}
                                  </a>
                                  <a href={`tel:${encodeURIComponent(order.customerPhone)}`}>
                                    {order.customerPhone}
                                  </a>
                                </span>
                                <span>
                                  <strong>Delivery address</strong>
                                  {[order.addressLine1, order.addressLine2, order.city, order.region, order.postalCode, order.country]
                                    .filter(Boolean)
                                    .join(", ") || "No address provided"}
                                </span>
                              </div>
                              <ul className="admin-order-items">
                                {order.items.map((item, index) => (
                                  <li key={`${item.productSku}-${index}`}>
                                    <StoreImage
                                      alt={item.productName}
                                      className="order-item-thumbnail"
                                      height={52}
                                      src={item.imageUrl || "/products/bead-object.svg"}
                                      width={52}
                                    />
                                    <span className="admin-order-item__description">
                                      {item.productName}
                                      <small>{item.productSku} · Qty {item.quantity}</small>
                                      <small>
                                        {item.hsnCode ? `HSN ${item.hsnCode} · ` : ""}
                                        GST {item.taxRatePercent}% · Taxable {formatPrice(item.taxableValuePaise)} · {formatPrice(item.gstPaise)}
                                      </small>
                                    </span>
                                    <span className="admin-order-item__total">
                                      {item.unitPricePaise === 0 && order.couponCode ? "Free gift" : formatPrice(item.unitPricePaise * item.quantity)}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                              <div className="admin-order-totals">
                                <span>Items subtotal <strong>{formatPrice(order.subtotalPaise)}</strong></span>
                                {order.discountPaise > 0 ? <span>{order.couponCode} ({order.couponPercent}% off) <strong>−{formatPrice(order.discountPaise)}</strong></span> : order.couponCode ? <span>{order.couponCode} · Free gift</span> : null}
                                <span>Shipping <strong>{formatPrice(order.shippingPaise)}</strong></span>
                                <span>Included GST <strong>{formatPrice(totalGstPaise)}</strong></span>
                                <span>Total <strong>{formatPrice(order.totalPaise)}</strong></span>
                              </div>
                            </div>
                          </details>
                          {action ? (
                            <>
                              <button
                                className={action.status === "cancelled" ? "admin-order-cancel" : "admin-row-action"}
                                disabled={busyReference === order.publicReference}
                                onClick={() => void updateOrder(order.publicReference, action.status)}
                                type="button"
                              >
                                {busyReference === order.publicReference ? "Updating…" : action.label}
                              </button>
                            </>
                          ) : order.status === "payment_review" ? (
                            <span className="admin-order-review-note">
                              Review payment and stock before fulfilment.
                            </span>
                          ) : null}
                        </div>
                      </article>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <div className="admin-order-filter-empty">
                <h2>No matching orders</h2>
                <p>Try a different search or order status.</p>
                <button
                  className="admin-secondary-action"
                  onClick={() => {
                    setSearch("");
                    setFilter("all");
                    setPage(1);
                  }}
                  type="button"
                >
                  Clear filters
                </button>
              </div>
            )}
            <AdminPagination
              itemLabel="orders"
              onPageChange={setPage}
              onPageSizeChange={(nextPageSize) => {
                setPageSize(nextPageSize);
                setPage(1);
              }}
              page={currentPage}
              pageSize={pageSize}
              placement="navigation"
              total={filteredOrders.length}
            />
          </section>
        </>
      ) : loading ? (
        <section aria-label="Loading orders" className="admin-order-loading" role="status">
          <span />
          <span />
          <span />
          <p>Loading recent orders…</p>
        </section>
      ) : !error ? (
        <section className="admin-panel admin-order-empty">
          <span aria-hidden="true" className="admin-order-empty__icon">↗</span>
          <p className="section-kicker">Store operations</p>
          <h2 className="admin-panel-title">
            {filter === "trash"
              ? "Trash is empty"
              : "Your orders will appear here"}
          </h2>
          <p className="admin-help">
            {filter === "trash"
              ? "Orders moved to Trash will appear here. You can restore them before the 30-day retention period ends."
              : "Once a customer places an order, you can review payment, customer, delivery, and item details from this page."}
          </p>
          <button
            className="admin-secondary-action"
            onClick={() => {
              setLoading(true);
              setRefreshToken((token) => token + 1);
            }}
            type="button"
          >
            Check for orders
          </button>
        </section>
      ) : null}
    </div>
  );
}
