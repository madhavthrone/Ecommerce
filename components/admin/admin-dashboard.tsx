import Link from "next/link";
import { StatusPanel } from "@/components/store/status-panel";
import { formatPrice } from "@/lib/store-data";

type RecentProduct = {
  id: string;
  name: string;
  sku: string;
  isActive: boolean;
  createdAt: Date;
};

type RecentOrder = {
  publicReference: string;
  status: string;
  totalPaise: number;
  createdAt: Date;
};

function formatOrderStatus(status: string) {
  const formatted = status.replaceAll("_", " ");
  return formatted.charAt(0).toLocaleUpperCase() + formatted.slice(1);
}

export function AdminDashboard({
  categoryCount,
  activeProducts,
  draftProducts,
  lowStockProducts,
  lowStockThreshold,
  outOfStockProducts,
  ordersNeedingAttention,
  pendingReviews,
  pendingRequests,
  recentProducts,
  recentOrders,
}: {
  categoryCount: number;
  activeProducts: number;
  draftProducts: number;
  lowStockProducts: number;
  lowStockThreshold: number;
  outOfStockProducts: number;
  ordersNeedingAttention: number;
  pendingReviews: number;
  pendingRequests: number;
  recentProducts: RecentProduct[];
  recentOrders: RecentOrder[];
}) {
  const formatDate = (date: Date) =>
    new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(date);

  const metrics = [
    {
      label: "Active categories",
      detail: "Available in the storefront",
      value: categoryCount,
      href: "/admin/categories",
    },
    {
      label: "Published products",
      detail: "Visible to customers",
      value: activeProducts,
      href: "/admin/products",
    },
    {
      label: "Draft products",
      detail: "Not currently published",
      value: draftProducts,
      href: "/admin/products",
    },
    {
      label: "Low stock",
      detail: `Published products with 1–${lowStockThreshold} left`,
      value: lowStockProducts,
      href: "/admin/products",
    },
    {
      label: "Out of stock",
      detail: "Published products unavailable now",
      value: outOfStockProducts,
      href: "/admin/products",
    },
    {
      label: "Orders needing attention",
      detail: "Payment review or fulfilment",
      value: ordersNeedingAttention,
      href: "/admin/orders",
    },
    {
      label: "Reviews awaiting approval",
      detail: "Customer reviews to moderate",
      value: pendingReviews,
      href: "/admin/reviews",
    },
    {
      label: "Customer requests",
      detail: "Returns or cancellations to review",
      value: pendingRequests,
      href: "/admin/order-requests",
    },
  ];

  return (
    <div className="admin-page">
      <header className="admin-page-header">
        <div>
          <p className="section-kicker">Private workspace</p>
          <h1>Overview</h1>
          <p>Track catalogue health and jump straight to work that needs attention.</p>
        </div>
        <Link className="admin-primary-action" href="/admin/products/new">
          Add product
        </Link>
      </header>

      <section aria-label="Store metrics" className="admin-metrics">
        {metrics.map((metric) => (
          <Link className="admin-metric" href={metric.href} key={metric.label}>
            <span>{metric.label}</span>
            <strong>{metric.value}</strong>
            <small>{metric.detail}</small>
          </Link>
        ))}
      </section>

      <div className="admin-overview-panels">
        <section
          aria-labelledby="admin-recent-products-title"
          className="admin-panel admin-recent"
        >
          <div className="admin-products-heading">
            <div>
              <p className="section-kicker">Catalogue</p>
              <h2 className="admin-panel-title" id="admin-recent-products-title">
                Recently added
              </h2>
            </div>
            <Link className="admin-text-link" href="/admin/products">
              View all
            </Link>
          </div>
          {recentProducts.length ? (
            <ul className="admin-recent-list">
              {recentProducts.map((product) => (
                <li key={product.id}>
                  <div className="admin-dashboard-item">
                    <Link
                      className="admin-dashboard-item__link"
                      href={
                        product.isActive
                          ? `/product/${encodeURIComponent(product.sku)}`
                          : `/admin/products/${product.id}/edit`
                      }
                    >
                      {product.name}
                    </Link>
                    <span className="admin-dashboard-item__meta">
                      SKU {product.sku} · Added {formatDate(product.createdAt)}
                    </span>
                  </div>
                  <span
                    className={`admin-dashboard-status${product.isActive ? " is-live" : ""}`}
                  >
                    {product.isActive ? "Published" : "Draft"}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <StatusPanel
              action={{ href: "/admin/products/new", label: "Add first product" }}
              className="status-panel--compact"
              description="Published and draft products will appear here after you add them."
              kicker="Catalogue"
              title="No products yet"
            />
          )}
        </section>

        <section
          aria-labelledby="admin-recent-orders-title"
          className="admin-panel admin-recent"
        >
          <div className="admin-products-heading">
            <div>
              <p className="section-kicker">Fulfilment</p>
              <h2 className="admin-panel-title" id="admin-recent-orders-title">
                Recent orders
              </h2>
            </div>
            <Link className="admin-text-link" href="/admin/orders">
              View all
            </Link>
          </div>
          {recentOrders.length ? (
            <ul className="admin-recent-list">
              {recentOrders.map((order) => (
                <li key={order.publicReference}>
                  <div className="admin-dashboard-item">
                    <Link
                      className="admin-dashboard-item__link"
                      href="/admin/orders"
                    >
                      {order.publicReference}
                    </Link>
                    <span className="admin-dashboard-item__meta">
                      Placed {formatDate(order.createdAt)}
                    </span>
                  </div>
                  <div className="admin-dashboard-order-summary">
                    <span className="admin-dashboard-status">
                      {formatOrderStatus(order.status)}
                    </span>
                    <strong>{formatPrice(order.totalPaise)}</strong>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <StatusPanel
              action={{ href: "/admin/orders", label: "Open orders" }}
              className="status-panel--compact"
              description="Orders will appear here when customers complete checkout."
              kicker="Fulfilment"
              title="No orders yet"
            />
          )}
        </section>
      </div>

      <p className="admin-local-note">
        Only administrators can upload and manage catalogue images.
      </p>
    </div>
  );
}
