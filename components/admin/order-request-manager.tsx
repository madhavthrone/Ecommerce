"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AdminPagination,
  type AdminPageSize,
} from "@/components/admin/admin-pagination";
import { extractErrorMessage, fetchWithRetry } from "@/lib/fetch-client";

type OrderRequest = {
  id: string;
  publicReference: string;
  customerName: string;
  customerEmail: string;
  kind: "cancellation" | "return";
  status: string;
  reason: string;
  message: string;
  createdAt: string;
};

export function OrderRequestManager() {
  const [requests, setRequests] = useState<OrderRequest[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<AdminPageSize>(25);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const pageCount = Math.max(1, Math.ceil(requests.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pagedRequests = requests.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchWithRetry("/api/admin/order-requests", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const body: unknown = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(
            extractErrorMessage(body, "Could not load customer requests."),
          );
        }
        if (
          typeof body !== "object" ||
          body === null ||
          !("requests" in body) ||
          !Array.isArray(body.requests)
        ) {
          throw new Error("The customer request response was invalid.");
        }
        setRequests(body.requests as OrderRequest[]);
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setError(
            reason instanceof Error
              ? reason.message
              : "Could not load customer requests.",
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  async function decide(id: string, decision: "approved" | "rejected") {
    if (busyId) return;
    setBusyId(id);
    setError("");
    try {
      const response = await fetchWithRetry(
        `/api/admin/order-requests/${encodeURIComponent(id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ decision }),
        },
        { retries: 0 },
      );
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          extractErrorMessage(body, "Could not update this request."),
        );
      }
      setRequests((current) => current.filter((item) => item.id !== id));
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not update this request.",
      );
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="admin-page">
      <header className="admin-page-header">
        <div>
          <p className="section-kicker">Customer aftercare</p>
          <h1>Cancellation &amp; return requests</h1>
          <p>Review the customer’s reason and any additional questions.</p>
        </div>
      </header>
      {error ? <p className="account-message" role="alert">{error}</p> : null}
      {!loading && requests.length ? (
        <AdminPagination
          itemLabel="requests"
          onPageChange={setPage}
          onPageSizeChange={(nextPageSize) => {
            setPageSize(nextPageSize);
            setPage(1);
          }}
          page={currentPage}
          pageSize={pageSize}
          placement="summary"
          total={requests.length}
        />
      ) : null}
      {loading ? (
        <p className="admin-help" role="status">Loading requests…</p>
      ) : requests.length ? (
        <ol className="order-request-list">
          {pagedRequests.map((item) => (
            <li className="admin-panel order-request-card" key={item.id}>
              <div className="order-request-card__heading">
                <div>
                  <p className="section-kicker">
                    {item.kind === "return" ? "Return request" : "Cancellation request"}
                  </p>
                  <h2>{item.customerName}</h2>
                  <Link href={`/orders/${encodeURIComponent(item.publicReference)}`}>
                    Order {item.publicReference}
                  </Link>
                  <a href={`mailto:${encodeURIComponent(item.customerEmail)}`}>
                    {item.customerEmail}
                  </a>
                </div>
                <time dateTime={item.createdAt}>
                  {new Date(item.createdAt).toLocaleString("en-IN", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </time>
              </div>
              <p><strong>Reason:</strong> {item.reason}</p>
              {item.message ? (
                <p><strong>Details / question:</strong> {item.message}</p>
              ) : null}
              {item.kind === "cancellation" ? (
                <p className="admin-help">
                  Approving a paid-order cancellation marks its refund as
                  pending; issue any refund manually through the payment
                  provider. COD cancellations release reserved stock.
                </p>
              ) : (
                <p className="admin-help">
                  Return approval does not issue a refund automatically.
                  Coordinate the return and any refund manually.
                </p>
              )}
              <div className="order-request-card__actions">
                <button
                  className="admin-primary-action"
                  disabled={Boolean(busyId)}
                  onClick={() => void decide(item.id, "approved")}
                  type="button"
                >
                  {busyId === item.id ? "Updating…" : "Approve"}
                </button>
                <button
                  className="admin-secondary-action"
                  disabled={Boolean(busyId)}
                  onClick={() => void decide(item.id, "rejected")}
                  type="button"
                >
                  Reject
                </button>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="admin-panel order-request-empty">
          No customer cancellation or return requests need review.
        </p>
      )}
      {!loading && requests.length ? (
        <AdminPagination
          itemLabel="requests"
          onPageChange={setPage}
          onPageSizeChange={(nextPageSize) => {
            setPageSize(nextPageSize);
            setPage(1);
          }}
          page={currentPage}
          pageSize={pageSize}
          placement="navigation"
          total={requests.length}
        />
      ) : null}
    </div>
  );
}
