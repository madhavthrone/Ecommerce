import Link from "next/link";
import { StatusPanel } from "@/components/store/status-panel";

type RecentProduct = {
  id: string;
  name: string;
  sku: string;
  isActive: boolean;
};

export function AdminDashboard({
  categoryCount,
  activeProducts,
  draftProducts,
  lowStockProducts,
  recentProducts,
}: {
  categoryCount: number;
  activeProducts: number;
  draftProducts: number;
  lowStockProducts: number;
  recentProducts: RecentProduct[];
}) {
  const metrics = [
    { label: "Categories", value: categoryCount, href: "/admin/categories" },
    {
      label: "Published products",
      value: activeProducts,
      href: "/admin/products",
    },
    { label: "Draft products", value: draftProducts, href: "/admin/products" },
    {
      label: "Low stock (5 or fewer)",
      value: lowStockProducts,
      href: "/admin/products",
    },
  ];

  return (
    <div className="admin-page">
      <header className="admin-page-header">
        <div>
          <p className="section-kicker">Private workspace</p>
          <h1>Overview</h1>
          <p>Manage the catalogue and keep product availability up to date.</p>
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
          </Link>
        ))}
      </section>

      <section className="admin-panel admin-recent">
        <div className="admin-products-heading">
          <div>
            <p className="section-kicker">Catalogue</p>
            <h2 className="admin-panel-title">Recently added</h2>
          </div>
          <Link className="admin-text-link" href="/admin/products">
            View all products
          </Link>
        </div>
        {recentProducts.length ? (
          <ul className="admin-recent-list">
            {recentProducts.map((product) => (
              <li key={product.id}>
                <Link
                  href={
                    product.isActive
                      ? `/product/${encodeURIComponent(product.sku)}`
                      : `/admin/products/${product.id}/edit`
                  }
                >
                  {product.name}
                </Link>
                <span className={product.isActive ? "is-live" : ""}>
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

      <p className="admin-local-note">
        Cloudinary-backed uploads are used when Cloudinary credentials are set.
        Local development can save uploads in the app, and only administrators
        can upload images.
      </p>
    </div>
  );
}
