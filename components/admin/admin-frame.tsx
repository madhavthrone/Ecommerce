"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import {
  AdminNotificationDropdown,
  useAdminNotifications,
} from "@/components/admin/admin-notification-center";
import { BrandLogo } from "@/components/store/brand-logo";

const navigation = [
  { label: "Overview", href: "/admin" },
  { label: "Products", href: "/admin/products" },
  { label: "Categories", href: "/admin/categories" },
  { label: "Orders", href: "/admin/orders" },
  { label: "Coupons", href: "/admin/coupons" },
  { label: "Customers", href: "/admin/users" },
  { label: "Order requests", href: "/admin/order-requests" },
  { label: "Reviews", href: "/admin/reviews" },
  { label: "Reels", href: "/admin/reels" },
  { label: "Notifications", href: "/admin/notifications" },
];

export function AdminFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { data, error, loading } = useAdminNotifications();

  return (
    <>
      <header className="admin-global-header">
        <Link
          aria-label="Tulsimalas admin"
          className="admin-global-header__brand"
          href="/admin"
        >
          <BrandLogo alt="" className="admin-global-header__brand-image" />
        </Link>
        <div className="admin-global-header__actions">
          <Link className="admin-global-header__store-link" href="/">
            View store
          </Link>
          <AdminNotificationDropdown
            data={data}
            error={error}
            loading={loading}
          />
        </div>
      </header>
      <div className="admin-shell">
        <aside className="admin-sidebar">
          <p className="admin-sidebar-label">Workspace</p>
          <nav aria-label="Admin navigation" className="admin-sidebar-nav">
            {navigation.map((item) => {
              const active =
                item.href === "/admin"
                  ? pathname === item.href
                  : pathname.startsWith(item.href);
              return (
                <Link
                  aria-current={active ? "page" : undefined}
                  className={active ? "is-active" : ""}
                  href={item.href}
                  key={item.href}
                >
                  <span>{item.label}</span>
                  {item.href === "/admin/orders" && data?.orderCount ? (
                    <span
                      aria-label={`${data.orderCount} orders need attention`}
                      className="admin-nav-count"
                    >
                      {data.orderCount > 99 ? "99+" : data.orderCount}
                    </span>
                  ) : null}
                  {item.href === "/admin/reviews" && data?.reviewCount ? (
                    <span
                      aria-label={`${data.reviewCount} reviews await approval`}
                      className="admin-nav-count"
                    >
                      {data.reviewCount > 99 ? "99+" : data.reviewCount}
                    </span>
                  ) : null}
                  {item.href === "/admin/order-requests" &&
                  data?.serviceRequestCount ? (
                    <span
                      aria-label={`${data.serviceRequestCount} customer requests need review`}
                      className="admin-nav-count"
                    >
                      {data.serviceRequestCount > 99
                        ? "99+"
                        : data.serviceRequestCount}
                    </span>
                  ) : null}
                </Link>
              );
            })}
            <details className="admin-new-menu">
              <summary>New</summary>
              <div className="admin-new-menu__items">
                <Link href="/admin/products/new">Product</Link>
                <Link href="/admin/categories/new">Category</Link>
              </div>
            </details>
          </nav>
          <Link
            aria-current={
              pathname.startsWith("/admin/settings") ? "page" : undefined
            }
            className={`admin-settings-link${pathname.startsWith("/admin/settings") ? " is-active" : ""}`}
            href="/admin/settings"
          >
            Settings
          </Link>
        </aside>
        <main className="admin-content">{children}</main>
      </div>
    </>
  );
}
