"use client";

import {
  Fragment,
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from "react";
import {
  ADMIN_PAGE_SIZES,
  AdminPagination,
  type AdminPageSize,
} from "@/components/admin/admin-pagination";

type CustomerUser = {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  isDisabled: boolean;
  createdAt: string;
  orderCount: number;
};

type UserList = {
  users: CustomerUser[];
  page: number;
  pageSize: AdminPageSize;
  pageCount: number;
  total: number;
};

type PendingConfirmation = {
  userId: string;
  action: "promote" | "disable" | "delete";
};

function isCustomerUser(value: unknown): value is CustomerUser {
  if (typeof value !== "object" || value === null) return false;
  const user = value as Record<string, unknown>;
  return (
    typeof user.id === "string" &&
    typeof user.name === "string" &&
    typeof user.email === "string" &&
    typeof user.emailVerified === "boolean" &&
    typeof user.isDisabled === "boolean" &&
    typeof user.createdAt === "string" &&
    typeof user.orderCount === "number"
  );
}

function getErrorMessage(value: unknown, fallback: string) {
  return typeof value === "object" &&
    value !== null &&
    "message" in value &&
    typeof value.message === "string"
    ? value.message
    : fallback;
}

function isAdminPageSize(value: number): value is AdminPageSize {
  return ADMIN_PAGE_SIZES.some((pageSize) => pageSize === value);
}

export function AdminUserManager() {
  const [users, setUsers] = useState<CustomerUser[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<AdminPageSize>(25);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [pendingConfirmation, setPendingConfirmation] =
    useState<PendingConfirmation | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [promotionPassword, setPromotionPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadUsers = useCallback(
    async (
      requestedPage = page,
      requestedQuery = query,
      requestedPageSize = pageSize,
    ) => {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({
          page: String(requestedPage),
          pageSize: String(requestedPageSize),
          q: requestedQuery,
        });
        const response = await fetch(`/api/admin/users?${params}`, {
          cache: "no-store",
        });
        const result: unknown = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(
            getErrorMessage(result, "Could not load customer accounts."),
          );
        }
        if (
          typeof result !== "object" ||
          result === null ||
          !("users" in result) ||
          !Array.isArray(result.users) ||
          !result.users.every(isCustomerUser) ||
          !("page" in result) ||
          typeof result.page !== "number" ||
          !("pageSize" in result) ||
          typeof result.pageSize !== "number" ||
          !isAdminPageSize(result.pageSize) ||
          !("pageCount" in result) ||
          typeof result.pageCount !== "number" ||
          !("total" in result) ||
          typeof result.total !== "number"
        ) {
          throw new Error("The customer account response was invalid.");
        }
        const list: UserList = {
          users: result.users,
          page: result.page,
          pageSize: result.pageSize,
          pageCount: result.pageCount,
          total: result.total,
        };
        setUsers(list.users);
        setPage(list.page);
        setPageSize(list.pageSize);
        setTotal(list.total);
      } catch (loadError) {
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Could not load customer accounts right now.",
        );
      } finally {
        setLoading(false);
      }
    },
    [page, pageSize, query],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadUsers();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadUsers]);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setQuery(searchInput.trim());
    setNotice("");
  }

  async function runAction(
    user: CustomerUser,
    action: "verification" | "disable" | "enable" | "delete" | "promote",
  ) {
    setBusyId(user.id);
    setError("");
    setNotice("");
    try {
      const request =
        action === "verification"
          ? {
              url: `/api/admin/users/${encodeURIComponent(user.id)}/verification`,
              method: "POST",
              body: undefined,
            }
          : action === "promote"
            ? {
                url: `/api/admin/users/${encodeURIComponent(user.id)}/promote`,
                method: "POST",
                body: JSON.stringify({ password: promotionPassword }),
              }
            : action === "delete"
            ? {
                url: `/api/admin/users/${encodeURIComponent(user.id)}`,
                method: "DELETE",
                body: JSON.stringify({ confirmation: "DELETE" }),
              }
            : {
                url: `/api/admin/users/${encodeURIComponent(user.id)}`,
                method: "PATCH",
                body: JSON.stringify({ isDisabled: action === "disable" }),
              };

      const response = await fetch(request.url, {
        method: request.method,
        headers: request.body
          ? { "Content-Type": "application/json" }
          : undefined,
        body: request.body,
      });
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          getErrorMessage(result, "Could not update this customer account."),
        );
      }
      setNotice(
        getErrorMessage(
          result,
          action === "verification"
            ? "Verification code requested."
            : action === "promote"
              ? "Customer promoted to administrator."
              : action === "delete"
                ? "Customer account deleted."
                : action === "disable"
                  ? "Customer account disabled."
                  : "Customer account enabled.",
        ),
      );
      setPendingConfirmation(null);
      setDeleteConfirmation("");
      setPromotionPassword("");
      await loadUsers(page, query, pageSize);
    } catch (actionError) {
      setError(
        actionError instanceof Error
          ? actionError.message
          : "Could not update this customer account right now.",
      );
    } finally {
      setBusyId("");
      setPromotionPassword("");
    }
  }

  return (
    <section className="admin-page admin-users-page">
      <header className="admin-page-header">
        <div>
          <p className="section-kicker">Account operations</p>
          <h1>Customers</h1>
          <p>
            Send email verification codes, disable or restore sign-in access,
            promote eligible customers to administrators, and remove customer
            accounts. Order records are retained with personal details
            anonymized when an account has order history.
          </p>
        </div>
      </header>

      <section aria-label="Customer accounts" className="admin-panel">
        <form className="admin-user-search" onSubmit={submitSearch}>
          <label className="account-field" htmlFor="admin-customer-search">
            <span>Search customers</span>
            <input
              autoComplete="off"
              className="account-input"
              id="admin-customer-search"
              maxLength={80}
              onChange={(event) => setSearchInput(event.currentTarget.value)}
              placeholder="Name or email"
              value={searchInput}
            />
          </label>
          <button className="admin-primary-action" type="submit">
            Search
          </button>
          {query ? (
            <button
              className="admin-secondary-action"
              onClick={() => {
                setSearchInput("");
                setQuery("");
                setPage(1);
                setNotice("");
              }}
              type="button"
            >
              Clear
            </button>
          ) : null}
        </form>

        {error ? (
          <div className="admin-inline-error" role="alert">
            <span>{error}</span>
            <button onClick={() => void loadUsers(page, query)} type="button">
              Retry
            </button>
          </div>
        ) : null}
        {notice ? (
          <p className="admin-success" role="status">
            {notice}
          </p>
        ) : null}
        {loading ? <p className="admin-reviews-empty">Loading…</p> : null}
        {!loading && !error && users.length === 0 ? (
          <p className="admin-reviews-empty">
            {query
              ? "No customer accounts match that search."
              : "No customer accounts yet."}
          </p>
        ) : null}

        {!loading ? (
          <AdminPagination
            disabled={loading}
            itemLabel="customers"
            onPageChange={setPage}
            onPageSizeChange={(nextPageSize) => {
              setPageSize(nextPageSize);
              setPage(1);
            }}
            page={page}
            pageSize={pageSize}
            placement="summary"
            total={total}
          />
        ) : null}
        <div
          aria-busy={loading}
          aria-label="Customer account table"
          className="admin-user-table-scroll"
          role="region"
          tabIndex={0}
        >
          <table className="admin-user-table">
            <thead>
              <tr>
                <th scope="col">Customer</th>
                <th scope="col">Email status</th>
                <th scope="col">Access</th>
                <th scope="col">Joined</th>
                <th scope="col">Orders</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => {
                const busy = busyId === user.id;
                const pending = pendingConfirmation?.userId === user.id;
                return (
                  <Fragment key={user.id}>
                    <tr>
                      <td className="admin-user-table__customer">
                        <strong>{user.name}</strong>
                        <span>{user.email}</span>
                      </td>
                      <td>
                        <span
                          className={`admin-user-badge${user.emailVerified ? " is-live" : ""}`}
                        >
                          {user.emailVerified ? "Verified" : "Unverified"}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`admin-user-badge${user.isDisabled ? " is-disabled" : " is-live"}`}
                        >
                          {user.isDisabled ? "Disabled" : "Active"}
                        </span>
                      </td>
                      <td>
                        {new Intl.DateTimeFormat("en-IN", {
                          dateStyle: "medium",
                        }).format(new Date(user.createdAt))}
                      </td>
                      <td>{user.orderCount}</td>
                      <td>
                        <details
                          className="admin-user-actions-menu"
                          onToggle={(event) => {
                            const menu = event.currentTarget;
                            if (!menu.open) return;
                            const trigger = menu.querySelector("summary");
                            const panel = menu.querySelector<HTMLElement>(".admin-user-actions-menu__items");
                            if (!trigger || !panel) return;
                            const triggerBounds = trigger.getBoundingClientRect();
                            const panelHeight = panel.getBoundingClientRect().height;
                            const spaceBelow = window.innerHeight - triggerBounds.bottom;
                            const spaceAbove = triggerBounds.top;
                            menu.dataset.placement = spaceBelow < panelHeight && spaceAbove > spaceBelow ? "top" : "bottom";
                          }}
                        >
                          <summary
                            aria-label={`Manage ${user.name}`}
                            className="admin-user-actions-menu__trigger"
                          >
                            <svg
                              aria-hidden="true"
                              fill="currentColor"
                              height="18"
                              viewBox="0 0 24 24"
                              width="18"
                            >
                              <circle cx="5" cy="12" r="1.8" />
                              <circle cx="12" cy="12" r="1.8" />
                              <circle cx="19" cy="12" r="1.8" />
                            </svg>
                          </summary>
                          <div
                            aria-label={`Actions for ${user.name}`}
                            className="admin-user-actions-menu__items"
                            role="group"
                          >
                            {!user.emailVerified && !user.isDisabled ? (
                              <button
                                className="admin-user-actions-menu__item"
                                disabled={busy}
                                onClick={(event) => {
                                  event.currentTarget
                                    .closest("details")
                                    ?.removeAttribute("open");
                                  void runAction(user, "verification");
                                }}
                                type="button"
                              >
                                {busy ? "Sending…" : "Send verification"}
                              </button>
                            ) : null}
                            {user.emailVerified && !user.isDisabled ? (
                              <button
                                className="admin-user-actions-menu__item"
                                disabled={busy}
                                onClick={(event) => {
                                  event.currentTarget
                                    .closest("details")
                                    ?.removeAttribute("open");
                                  setPendingConfirmation({
                                    userId: user.id,
                                    action: "promote",
                                  });
                                  setPromotionPassword("");
                                  setDeleteConfirmation("");
                                }}
                                type="button"
                              >
                                Promote to admin
                              </button>
                            ) : null}
                            {user.isDisabled ? (
                              <button
                                className="admin-user-actions-menu__item"
                                disabled={busy}
                                onClick={(event) => {
                                  event.currentTarget
                                    .closest("details")
                                    ?.removeAttribute("open");
                                  void runAction(user, "enable");
                                }}
                                type="button"
                              >
                                {busy ? "Enabling…" : "Enable"}
                              </button>
                            ) : (
                              <button
                                className="admin-user-actions-menu__item"
                                disabled={busy}
                                onClick={(event) => {
                                  event.currentTarget
                                    .closest("details")
                                    ?.removeAttribute("open");
                                  setPendingConfirmation({
                                    userId: user.id,
                                    action: "disable",
                                  });
                                  setPromotionPassword("");
                                  setDeleteConfirmation("");
                                }}
                                type="button"
                              >
                                Disable
                              </button>
                            )}
                            <button
                              className="admin-user-actions-menu__item is-danger"
                              disabled={busy}
                              onClick={(event) => {
                                event.currentTarget
                                  .closest("details")
                                  ?.removeAttribute("open");
                                setPendingConfirmation({
                                  userId: user.id,
                                  action: "delete",
                                });
                                setPromotionPassword("");
                                setDeleteConfirmation("");
                              }}
                              type="button"
                            >
                              Delete customer
                            </button>
                          </div>
                        </details>
                      </td>
                    </tr>
                    {pending ? (
                      <tr>
                        <td colSpan={6}>
                          <div className="admin-user-confirm">
                            {pendingConfirmation.action === "promote" ? (
                              <>
                                <p>
                                  Promoting {user.name} grants administrator
                                  access to the store. Confirm your current
                                  administrator password to continue.
                                </p>
                                <form
                                  className="admin-user-confirm__promotion-form"
                                  onSubmit={(event) => {
                                    event.preventDefault();
                                    void runAction(user, "promote");
                                  }}
                                >
                                  <label
                                    className="account-field"
                                    htmlFor={`promote-password-${user.id}`}
                                  >
                                    <span>Your current password</span>
                                    <input
                                      autoComplete="current-password"
                                      className="account-input"
                                      id={`promote-password-${user.id}`}
                                      maxLength={128}
                                      onChange={(event) =>
                                        setPromotionPassword(
                                          event.currentTarget.value,
                                        )
                                      }
                                      required
                                      type="password"
                                      value={promotionPassword}
                                    />
                                  </label>
                                  <button
                                    className="admin-primary-action"
                                    disabled={busy || !promotionPassword}
                                    type="submit"
                                  >
                                    {busy
                                      ? "Verifying and promoting…"
                                      : "Verify password and promote"}
                                  </button>
                                </form>
                              </>
                            ) : pendingConfirmation.action === "disable" ? (
                              <>
                                <p>
                                  Disable sign-in for {user.name}? Their current
                                  sessions will be revoked. You can enable the
                                  account again later.
                                </p>
                                <button
                                  className="admin-secondary-action"
                                  disabled={busy}
                                  onClick={() =>
                                    void runAction(user, "disable")
                                  }
                                  type="button"
                                >
                                  {busy ? "Disabling…" : "Confirm disable"}
                                </button>
                              </>
                            ) : (
                              <>
                                <p>
                                  {user.orderCount > 0
                                    ? `This permanently removes the account and personal details. Its ${user.orderCount} order${user.orderCount === 1 ? "" : "s"} and financial snapshots will remain with customer details anonymized.`
                                    : "This permanently deletes the account and its profile data."}
                                </p>
                                <label
                                  className="account-field"
                                  htmlFor={`delete-${user.id}`}
                                >
                                  <span>Type DELETE to confirm</span>
                                  <input
                                    autoComplete="off"
                                    className="account-input"
                                    id={`delete-${user.id}`}
                                    maxLength={6}
                                    onChange={(event) =>
                                      setDeleteConfirmation(
                                        event.currentTarget.value,
                                      )
                                    }
                                    value={deleteConfirmation}
                                  />
                                </label>
                                <button
                                  className="admin-user-delete-trigger"
                                  disabled={
                                    busy || deleteConfirmation !== "DELETE"
                                  }
                                  onClick={() => void runAction(user, "delete")}
                                  type="button"
                                >
                                  {busy
                                    ? "Deleting…"
                                    : "Permanently delete customer"}
                                </button>
                              </>
                            )}
                            <button
                              className="admin-user-cancel"
                              disabled={busy}
                              onClick={() => {
                                setPendingConfirmation(null);
                                setDeleteConfirmation("");
                                setPromotionPassword("");
                              }}
                              type="button"
                            >
                              Cancel
                            </button>
                          </div>
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        {!loading ? (
          <AdminPagination
            disabled={loading}
            itemLabel="customers"
            onPageChange={setPage}
            onPageSizeChange={(nextPageSize) => {
              setPageSize(nextPageSize);
              setPage(1);
            }}
            page={page}
            pageSize={pageSize}
            placement="navigation"
            total={total}
          />
        ) : null}
      </section>
    </section>
  );
}
