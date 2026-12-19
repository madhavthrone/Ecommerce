"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { getAdminApiError } from "@/components/admin/admin-client";
import {
  AdminPagination,
  type AdminPageSize,
} from "@/components/admin/admin-pagination";
import { ProductTagsField } from "@/components/admin/product-tags-field";
import { StatusPanel } from "@/components/store/status-panel";
import { StoreImage } from "@/components/store/store-image";
import { fetchWithTimeout } from "@/lib/fetch-client";
import { formatCategoryDisplayName, formatPrice } from "@/lib/store-data";

type Product = {
  id: string;
  name: string;
  slug: string;
  sku: string | null;
  tags: string[];
  pricePaise: number;
  compareAtPricePaise: number | null;
  stock: number;
  isActive: boolean;
  featured: boolean;
  categoryId: string;
  categoryIds: string[];
  category: { name: string };
  images: { id: string; url: string; altText: string }[];
};
type CategoryOption = { id: string; name: string };
type ProductFilter = "all" | "active" | "draft";

export function ProductList({
  initialProducts,
  categories,
}: {
  initialProducts: Product[];
  categories: CategoryOption[];
}) {
  const [products, setProducts] = useState(initialProducts);
  const [busyId, setBusyId] = useState("");
  const busyRef = useRef(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ProductFilter>("all");
  const [categoryId, setCategoryId] = useState("all");
  const [quickEditId, setQuickEditId] = useState("");
  const [quickValues, setQuickValues] = useState({
    price: "",
    stock: "",
    categoryId: "",
    tags: "",
  });
  const [deleteId, setDeleteId] = useState("");
  const [archiveId, setArchiveId] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<AdminPageSize>(25);

  const visibleProducts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return products.filter((product) => {
      if (filter === "active" && !product.isActive) return false;
      if (filter === "draft" && product.isActive) return false;
      if (
        categoryId !== "all" &&
        !product.categoryIds.includes(categoryId) &&
        product.categoryId !== categoryId
      ) return false;
      if (!query) return true;
      return [
        product.name,
        product.sku ?? "",
        product.slug,
        formatCategoryDisplayName(product.category.name),
        ...product.tags,
      ].some((value) => value.toLocaleLowerCase().includes(query));
    });
  }, [categoryId, filter, products, search]);
  const pageCount = Math.max(1, Math.ceil(visibleProducts.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pagedProducts = visibleProducts.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  async function patchProduct(product: Product, data: Record<string, unknown>, message: string) {
    if (busyRef.current) return false;
    busyRef.current = true;
    setBusyId(product.id);
    setError("");
    setNotice("");
    try {
      const response = await fetchWithTimeout(`/api/admin/products/${product.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        throw new Error(await getAdminApiError(response, "Could not update product."));
      }
      const body = (await response.json()) as { product: Partial<Product> };
      setProducts((current) =>
        current.map((item) =>
          item.id === product.id ? { ...item, ...body.product } : item,
        ),
      );
      setArchiveId("");
      setNotice(message);
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update product.");
      return false;
    } finally {
      busyRef.current = false;
      setBusyId("");
    }
  }

  async function saveQuickEdit(product: Product) {
    const price = Number(quickValues.price);
    const stock = Number(quickValues.stock);
    if (!Number.isFinite(price) || price <= 0 || !Number.isInteger(stock) || stock < 0) {
      setError("Enter a valid price and whole-number stock count.");
      return;
    }
    const saved = await patchProduct(
      product,
      {
        pricePaise: Math.round(price * 100),
        stock,
        categoryId: quickValues.categoryId,
        tags: quickValues.tags,
      },
      "Product quick edits saved.",
    );
    if (saved) {
      setQuickEditId("");
    }
  }

  async function deleteProduct(product: Product) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusyId(product.id);
    setError("");
    setNotice("");
    try {
      const response = await fetchWithTimeout(`/api/admin/products/${product.id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        throw new Error(await getAdminApiError(response, "Could not delete product."));
      }
      setProducts((current) => current.filter((item) => item.id !== product.id));
      setDeleteId("");
      setNotice("Product deleted.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not delete product.");
    } finally {
      busyRef.current = false;
      setBusyId("");
    }
  }

  return (
    <div className="admin-page">
      <header className="admin-page-header">
        <div>
          <p className="section-kicker">Catalogue and inventory</p>
          <h1>Products</h1>
          <p>Search products, make quick changes, or open the full editor.</p>
        </div>
        <Link className="admin-primary-action" href="/admin/products/new">
          Add product
        </Link>
      </header>

      {error ? <p className="account-message" role="alert">{error}</p> : null}
      {notice ? <p className="admin-success" role="status">{notice}</p> : null}

      <section className="admin-panel admin-products">
        <div className="admin-list-filters">
          <label className="account-field">
            <span>Search products</span>
            <input
              className="account-input"
              onChange={(event) => {
                setSearch(event.currentTarget.value);
                setPage(1);
              }}
              placeholder="Name, SKU, URL, or category"
              type="search"
              value={search}
            />
          </label>
          <label className="account-field">
            <span>Category</span>
            <select
              className="account-input"
              onChange={(event) => {
                setCategoryId(event.currentTarget.value);
                setPage(1);
              }}
              value={categoryId}
            >
              <option value="all">All categories</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>{formatCategoryDisplayName(category.name)}</option>
              ))}
            </select>
          </label>
          <label className="account-field">
            <span>Status</span>
            <select
              className="account-input"
              onChange={(event) => {
                setFilter(event.currentTarget.value as ProductFilter);
                setPage(1);
              }}
              value={filter}
            >
              <option value="all">All statuses</option>
              <option value="active">Published / active</option>
              <option value="draft">Draft / archived</option>
            </select>
          </label>
        </div>

        <div className="admin-products-heading">
          <h2 className="admin-panel-title">
            Products <span className="admin-count">{visibleProducts.length} total</span>
          </h2>
        </div>
        <AdminPagination
          itemLabel="products"
          onPageChange={setPage}
          onPageSizeChange={(nextPageSize) => {
            setPageSize(nextPageSize);
            setPage(1);
          }}
          page={currentPage}
          pageSize={pageSize}
          placement="summary"
          total={visibleProducts.length}
        />
        {pagedProducts.length ? (
          <div className="admin-product-list">
            {pagedProducts.map((product) => {
              const image = product.images[0];
              return (
                <article className="admin-product-row admin-product-row--managed" key={product.id}>
                  {image ? (
                    <StoreImage
                      alt={image.altText}
                      className="admin-product-image"
                      height={64}
                      src={image.url}
                      unoptimized
                      width={64}
                    />
                  ) : (
                    <div aria-hidden="true" className="admin-product-image-placeholder" />
                  )}
                  <div className="admin-product-info">
                    <h3>{product.name}</h3>
                    <p>
                      SKU {product.sku ?? "not assigned"} · {formatCategoryDisplayName(product.category.name)} ·{" "}
                      {formatPrice(product.pricePaise)} · {product.stock} in stock ·{" "}
                      {product.images.length} {product.images.length === 1 ? "image" : "images"}
                    </p>
                    {product.tags.length ? (
                      <ul aria-label={`${product.name} tags`} className="admin-product-tags">
                        {product.tags.map((tag) => (
                          <li className="admin-product-tag-pill" key={tag}>{tag}</li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                  <span className={product.isActive ? "admin-status is-live" : "admin-status"}>
                    {product.isActive ? "Published" : "Draft / archived"}
                  </span>
                  <div className="admin-product-actions">
                    <Link className="admin-secondary-action" href={`/admin/products/${product.id}/edit`}>
                      Edit
                    </Link>
                    <Link
                      aria-label={`Copy ${product.name}`}
                      className="admin-secondary-action"
                      href={`/admin/products/new?copy=${encodeURIComponent(product.id)}`}
                    >
                      Copy
                    </Link>
                    <button
                      className="admin-secondary-action"
                      disabled={busyId === product.id}
                      onClick={() => {
                        if (product.isActive) {
                          setArchiveId(archiveId === product.id ? "" : product.id);
                          setDeleteId("");
                          return;
                        }
                        void patchProduct(
                          product,
                          { isActive: true },
                          "Product published.",
                        );
                      }}
                      type="button"
                    >
                      {product.isActive ? "Archive" : "Publish"}
                    </button>
                    <button
                      className="admin-secondary-action"
                      onClick={() => {
                        setQuickEditId(quickEditId === product.id ? "" : product.id);
                        setQuickValues({
                          price: String(product.pricePaise / 100),
                          stock: String(product.stock),
                          categoryId: product.categoryId,
                          tags: product.tags.join(", "),
                        });
                      }}
                      type="button"
                    >
                      Quick edit
                    </button>
                    <button
                      className="admin-text-link"
                      onClick={() => {
                        setDeleteId(deleteId === product.id ? "" : product.id);
                        setArchiveId("");
                      }}
                      type="button"
                    >
                      Delete
                    </button>
                  </div>
                  {quickEditId === product.id ? (
                    <div className="admin-quick-edit">
                      <label className="account-field">
                        <span>Price (₹)</span>
                        <input
                          className="account-input"
                          min="0.01"
                          onChange={(event) => {
                            const price = event.currentTarget.value;
                            setQuickValues((current) => ({ ...current, price }));
                          }}
                          step="0.01"
                          type="number"
                          value={quickValues.price}
                        />
                      </label>
                      <label className="account-field">
                        <span>Stock</span>
                        <input
                          className="account-input"
                          min="0"
                          onChange={(event) => {
                            const stock = event.currentTarget.value;
                            setQuickValues((current) => ({ ...current, stock }));
                          }}
                          step="1"
                          type="number"
                          value={quickValues.stock}
                        />
                      </label>
                      <label className="account-field">
                        <span>Category</span>
                        <select
                          className="account-input"
                          onChange={(event) => {
                            const categoryId = event.currentTarget.value;
                            setQuickValues((current) => ({ ...current, categoryId }));
                          }}
                          value={quickValues.categoryId}
                        >
                          {categories.map((category) => (
                            <option key={category.id} value={category.id}>
                              {formatCategoryDisplayName(category.name)}
                            </option>
                          ))}
                        </select>
                      </label>
                      <ProductTagsField
                        onChange={(tags) =>
                          setQuickValues((current) => ({ ...current, tags }))
                        }
                        value={quickValues.tags}
                      />
                      <button
                        className="admin-primary-action"
                        disabled={busyId === product.id}
                        onClick={() => void saveQuickEdit(product)}
                        type="button"
                      >
                        {busyId === product.id ? "Saving…" : "Save quick edit"}
                      </button>
                    </div>
                  ) : null}
                  {archiveId === product.id ? (
                    <div className="admin-delete-confirm" role="group" aria-label={`Archive ${product.name}`}>
                      <span>Archive this product? It will immediately be hidden from the store.</span>
                      <button
                        className="admin-row-action"
                        disabled={busyId === product.id}
                        onClick={() =>
                          void patchProduct(
                            product,
                            { isActive: false },
                            "Product archived.",
                          )
                        }
                        type="button"
                      >
                        Confirm archive
                      </button>
                      <button className="admin-secondary-action" onClick={() => setArchiveId("")} type="button">
                        Keep published
                      </button>
                    </div>
                  ) : null}
                  {deleteId === product.id ? (
                    <div className="admin-delete-confirm" role="group" aria-label={`Delete ${product.name}`}>
                      <span>Delete this product? Products with order history must be archived.</span>
                      <button
                        className="admin-row-action"
                        disabled={busyId === product.id}
                        onClick={() => void deleteProduct(product)}
                        type="button"
                      >
                        Confirm delete
                      </button>
                      <button className="admin-secondary-action" onClick={() => setDeleteId("")} type="button">
                        Keep product
                      </button>
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        ) : products.length ? (
          <StatusPanel
            className="status-panel--compact"
            description="Try another search or filter to see products."
            kicker="No matches"
            title="No products match"
          />
        ) : (
          <StatusPanel
            action={{ href: "/admin/products/new", label: "Create a product" }}
            className="status-panel--compact"
            description="Add a product with its category, price, stock, and image gallery."
            kicker="Inventory"
            title="No products yet"
          />
        )}
        <AdminPagination
          itemLabel="products"
          onPageChange={setPage}
          onPageSizeChange={(nextPageSize) => {
            setPageSize(nextPageSize);
            setPage(1);
          }}
          page={currentPage}
          pageSize={pageSize}
          placement="navigation"
          total={visibleProducts.length}
        />
      </section>
    </div>
  );
}
