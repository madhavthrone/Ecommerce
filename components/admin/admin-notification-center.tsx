"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AdminPagination,
  type AdminPageSize,
} from "@/components/admin/admin-pagination";
import { StoreIcon } from "@/components/store/icons";
import { extractErrorMessage, fetchWithRetry } from "@/lib/fetch-client";

type NotificationKind = "order" | "review" | "request";

export type AdminNotification = {
  id: string;
  kind: NotificationKind;
  title: string;
  detail: string;
  href: string;
  createdAt: string;
};

export type AdminNotificationData = {
  orderCount: number;
  reviewCount: number;
  serviceRequestCount: number;
  notifications: AdminNotification[];
};

function isAdminNotification(value: unknown): value is AdminNotification {
  if (typeof value !== "object" || value === null) return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === "string" &&
    (item.kind === "order" || item.kind === "review" || item.kind === "request") &&
    typeof item.title === "string" &&
    typeof item.detail === "string" &&
    typeof item.href === "string" &&
    typeof item.createdAt === "string"
  );
}

function isAdminNotificationData(value: unknown): value is AdminNotificationData {
  if (typeof value !== "object" || value === null) return false;
  const data = value as Record<string, unknown>;
  return (
    typeof data.orderCount === "number" &&
    Number.isInteger(data.orderCount) &&
    data.orderCount >= 0 &&
    typeof data.reviewCount === "number" &&
    Number.isInteger(data.reviewCount) &&
    data.reviewCount >= 0 &&
    typeof data.serviceRequestCount === "number" &&
    Number.isInteger(data.serviceRequestCount) &&
    data.serviceRequestCount >= 0 &&
    Array.isArray(data.notifications) &&
    data.notifications.every(isAdminNotification)
  );
}

export function useAdminNotifications() {
  const [data, setData] = useState<AdminNotificationData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadNotifications() {
      try {
        const response = await fetchWithRetry("/api/admin/notifications", {
          cache: "no-store",
          signal: controller.signal,
        });
        const body: unknown = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(
            extractErrorMessage(body, "Could not load admin notifications."),
          );
        }
        if (!isAdminNotificationData(body)) {
          throw new Error("The admin notification response was invalid.");
        }
        if (active) {
          setData(body);
          setError("");
        }
      } catch (reason) {
        if (!active || controller.signal.aborted) return;
        setError(
          reason instanceof Error
            ? reason.message
            : "Could not load admin notifications.",
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadNotifications();
    const timer = window.setInterval(() => {
      void loadNotifications();
    }, 60_000);

    return () => {
      active = false;
      controller.abort();
      window.clearInterval(timer);
    };
  }, [refreshKey]);

  return {
    data,
    error,
    loading,
    refresh: () => {
      setLoading((current) => current || data === null);
      setRefreshKey((current) => current + 1);
    },
  };
}

function formatNotificationDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function NotificationList({
  notifications,
}: {
  notifications: AdminNotification[];
}) {
  return (
    <ul className="admin-notification-list">
      {notifications.map((item) => (
        <li key={item.id}>
          <Link className="admin-notification-item" href={item.href}>
            <span className={`admin-notification-item__type is-${item.kind}`}>
              {item.kind === "order"
                ? "Order"
                : item.kind === "review"
                  ? "Review"
                  : "Request"}
            </span>
            <span className="admin-notification-item__copy">
              <strong>{item.title}</strong>
              <span>{item.detail}</span>
              <time dateTime={item.createdAt}>
                {formatNotificationDate(item.createdAt)}
              </time>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function AdminNotificationDropdown({
  data,
  error,
  loading,
}: {
  data: AdminNotificationData | null;
  error: string;
  loading: boolean;
}) {
  const count =
    (data?.orderCount ?? 0) +
    (data?.reviewCount ?? 0) +
    (data?.serviceRequestCount ?? 0);

  return (
    <details className="admin-notification-menu">
      <summary aria-label={`Notifications, ${count} pending`}>
        <StoreIcon name="bell" size={19} />
        <span className="sr-only">Notifications</span>
        {count > 0 ? (
          <span aria-hidden="true" className="admin-notification-total">
            {count > 99 ? "99+" : count}
          </span>
        ) : null}
      </summary>
      <div className="admin-notification-menu__panel">
        <div className="admin-notification-menu__heading">
          <div>
            <strong>Notifications</strong>
            <span>
              {data?.orderCount ?? 0} orders · {data?.reviewCount ?? 0} reviews
              {" · "}{data?.serviceRequestCount ?? 0} requests
            </span>
          </div>
          <Link href="/admin/notifications">View all</Link>
        </div>
        {error ? (
          <p className="admin-notification-error" role="alert">{error}</p>
        ) : loading && !data ? (
          <p className="admin-notification-empty" role="status">Loading notifications…</p>
        ) : data?.notifications.length ? (
          <NotificationList notifications={data.notifications.slice(0, 8)} />
        ) : (
          <p className="admin-notification-empty">You’re all caught up.</p>
        )}
      </div>
    </details>
  );
}

export function AdminNotificationInbox() {
  const { data, error, loading, refresh } = useAdminNotifications();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<AdminPageSize>(25);
  const notifications = data?.notifications ?? [];
  const pageCount = Math.max(1, Math.ceil(notifications.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pagedNotifications = notifications.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  return (
    <section className="admin-page">
      <header className="admin-page-header">
        <div>
          <p className="section-kicker">Workspace updates</p>
          <h1>Notifications</h1>
          <p>Orders, reviews, and customer requests that need attention.</p>
        </div>
        <button
          className="admin-secondary-action"
          onClick={refresh}
          type="button"
        >
          Refresh
        </button>
      </header>
      {data ? (
        <div className="admin-notification-summary">
          <Link href="/admin/orders">
            <span>Orders needing attention</span>
            <strong>{data.orderCount}</strong>
          </Link>
          <Link href="/admin/reviews">
            <span>Reviews awaiting approval</span>
            <strong>{data.reviewCount}</strong>
          </Link>
          <Link href="/admin/order-requests">
            <span>Customer requests to review</span>
            <strong>{data.serviceRequestCount}</strong>
          </Link>
        </div>
      ) : null}
      {error ? (
        <div className="admin-inline-error" role="alert">
          <span>{error}</span>
          <button onClick={refresh} type="button">Retry</button>
        </div>
      ) : null}
      {data && notifications.length ? (
        <AdminPagination
          disabled={loading}
          itemLabel="notifications"
          onPageChange={setPage}
          onPageSizeChange={(nextPageSize) => {
            setPageSize(nextPageSize);
            setPage(1);
          }}
          page={currentPage}
          pageSize={pageSize}
          placement="summary"
          total={notifications.length}
        />
      ) : null}
      {loading && !data ? (
        <p className="admin-notification-empty" role="status">
          Loading notifications…
        </p>
      ) : null}
      {data?.notifications.length ? (
        <section
          aria-label="Orders, reviews, and customer requests"
          className="admin-panel admin-notification-inbox"
        >
          <NotificationList notifications={pagedNotifications} />
          <AdminPagination
            disabled={loading}
            itemLabel="notifications"
            onPageChange={setPage}
            onPageSizeChange={(nextPageSize) => {
              setPageSize(nextPageSize);
              setPage(1);
            }}
            page={currentPage}
            pageSize={pageSize}
            placement="navigation"
            total={notifications.length}
          />
        </section>
      ) : data && !error ? (
        <p className="admin-notification-empty">You’re all caught up.</p>
      ) : null}
      {data &&
      data.orderCount + data.reviewCount + data.serviceRequestCount >
        data.notifications.length ? (
        <p className="admin-notification-limit">
          Showing the latest 100 pending items. Resolve older items from Orders,
          Reviews, or Order requests.
        </p>
      ) : null}
    </section>
  );
}
