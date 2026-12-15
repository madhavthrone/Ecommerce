"use client";

import Link from "next/link";
import { useMemo, useRef, useState, type FormEvent } from "react";
import {
  getAdminApiError,
  uploadAdminImage,
  validateImageFiles,
} from "@/components/admin/admin-client";
import {
  AdminPagination,
  type AdminPageSize,
} from "@/components/admin/admin-pagination";
import { StatusPanel } from "@/components/store/status-panel";
import { StoreImage } from "@/components/store/store-image";
import { fetchWithTimeout } from "@/lib/fetch-client";
import { formatCategoryDisplayName } from "@/lib/store-data";

type Category = {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string | null;
  isActive: boolean;
  showOnHome: boolean;
  _count: { products: number };
};

export function CategoryManager({ initialCategories }: { initialCategories: Category[] }) {
  const [categories, setCategories] = useState(initialCategories);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<AdminPageSize>(25);
  const [editingId, setEditingId] = useState("");
  const [editImage, setEditImage] = useState<File | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState("");
  const [confirmDeactivateId, setConfirmDeactivateId] = useState("");
  const [busyId, setBusyId] = useState("");
  const busyRef = useRef(false);

  const visibleCategories = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return categories.filter((category) => {
      if (statusFilter === "active" && !category.isActive) return false;
      if (statusFilter === "inactive" && category.isActive) return false;
      return (
        !query ||
        [formatCategoryDisplayName(category.name), category.slug, category.description]
          .some((value) => value.toLocaleLowerCase().includes(query))
      );
    });
  }, [categories, search, statusFilter]);
  const pageCount = Math.max(1, Math.ceil(visibleCategories.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pagedCategories = visibleCategories.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  async function updateCategory(
    category: Category,
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    if (busyRef.current) return;
    const formData = new FormData(event.currentTarget);
    const submittedName = String(formData.get("name") ?? "").trim();
    if (!submittedName) {
      setError("Enter a category name.");
      return;
    }
    const name = formatCategoryDisplayName(submittedName) === formatCategoryDisplayName(category.name)
      ? category.name
      : submittedName;

    busyRef.current = true;
    setBusyId(category.id);
    setError("");
    setNotice("");
    try {
      const body: Record<string, unknown> = {
        name,
        description: String(formData.get("description") ?? ""),
        showOnHome: formData.get("showOnHome") === "on",
      };
      if (editImage) {
        const imageError = validateImageFiles([editImage], 1);
        if (imageError) throw new Error(imageError);
        body.imageUrl = (await uploadAdminImage(editImage)).url;
      }
      const response = await fetchWithTimeout(`/api/admin/categories/${category.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        throw new Error(await getAdminApiError(response, "Could not update category."));
      }
      const data = (await response.json()) as { category: Category };
      setCategories((current) =>
        current.map((item) => item.id === category.id ? data.category : item)
          .sort((a, b) => a.name.localeCompare(b.name)),
      );
      setEditingId("");
      setEditImage(null);
      setNotice("Category updated.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update category.");
    } finally {
      busyRef.current = false;
      setBusyId("");
    }
  }

  async function toggleCategory(category: Category) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusyId(category.id);
    setError("");
    setNotice("");
    try {
      const response = await fetchWithTimeout(`/api/admin/categories/${category.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !category.isActive }),
      });
      if (!response.ok) {
        throw new Error(await getAdminApiError(response, "Could not update category."));
      }
      const data = (await response.json()) as { category: Category };
      setCategories((current) =>
        current.map((item) => item.id === category.id ? data.category : item),
      );
      setConfirmDeactivateId("");
      setNotice(category.isActive ? "Category deactivated." : "Category activated.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update category.");
    } finally {
      busyRef.current = false;
      setBusyId("");
    }
  }

  async function deleteCategory(category: Category) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusyId(category.id);
    setError("");
    setNotice("");
    try {
      const response = await fetchWithTimeout(`/api/admin/categories/${category.id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        throw new Error(await getAdminApiError(response, "Could not delete category."));
      }
      setCategories((current) => current.filter((item) => item.id !== category.id));
      setConfirmDeleteId("");
      setNotice("Category deleted.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not delete category.");
    } finally {
      busyRef.current = false;
      setBusyId("");
    }
  }

  return (
    <div className="admin-page">
      <header className="admin-page-header">
        <div>
          <p className="section-kicker">Catalogue organization</p>
          <h1>Categories</h1>
          <p>Each product belongs to one category. Subcategories are not used.</p>
        </div>
        <Link className="admin-primary-action" href="/admin/categories/new">
          Add category
        </Link>
      </header>

      {error ? <p className="account-message" role="alert">{error}</p> : null}
      {notice ? <p className="admin-success" role="status">{notice}</p> : null}

      <section className="admin-panel admin-categories-panel">
        <div className="admin-list-filters">
          <label className="account-field">
            <span>Search categories</span>
            <input
              className="account-input"
              onChange={(event) => {
                setSearch(event.currentTarget.value);
                setPage(1);
              }}
              placeholder="Name, URL, or description"
              type="search"
              value={search}
            />
          </label>
          <label className="account-field">
            <span>Status</span>
            <select
              className="account-input"
              onChange={(event) => {
                setStatusFilter(event.currentTarget.value as typeof statusFilter);
                setPage(1);
              }}
              value={statusFilter}
            >
              <option value="all">All categories</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive / archived</option>
            </select>
          </label>
        </div>
        <div className="admin-products-heading">
          <div>
            <p className="section-kicker">Catalogue</p>
            <h2 className="admin-panel-title">
              All categories <span className="admin-count">{visibleCategories.length} of {categories.length}</span>
            </h2>
          </div>
        </div>
        <AdminPagination
          itemLabel="categories"
          onPageChange={setPage}
          onPageSizeChange={(nextPageSize) => {
            setPageSize(nextPageSize);
            setPage(1);
          }}
          page={currentPage}
          pageSize={pageSize}
          placement="summary"
          total={visibleCategories.length}
        />
        {visibleCategories.length ? (
          <ul className="admin-category-grid">
            {pagedCategories.map((category) => (
              <li className="admin-category-card" key={category.id}>
                {category.imageUrl ? (
                  <StoreImage
                    alt=""
                    aria-hidden="true"
                    className="admin-category-image"
                    height={240}
                    src={category.imageUrl}
                    unoptimized
                    width={240}
                  />
                ) : (
                  <div className="admin-category-image" />
                )}
                <div>
                  <h3>{formatCategoryDisplayName(category.name)}</h3>
                  <p>{category._count.products} products</p>
                </div>
                <span className={category.isActive ? "admin-status is-live" : "admin-status"}>
                  {category.isActive ? "Active" : "Archived"}
                </span>
                <div className="admin-category-actions">
                  <button
                    className="admin-secondary-action"
                    disabled={busyId === category.id}
                    onClick={() => {
                      if (category.isActive && category._count.products > 0) {
                        setConfirmDeactivateId(
                          confirmDeactivateId === category.id ? "" : category.id,
                        );
                        setConfirmDeleteId("");
                        return;
                      }
                      void toggleCategory(category);
                    }}
                    type="button"
                  >
                    {category.isActive ? "Deactivate" : "Activate"}
                  </button>
                  <button
                    className="admin-secondary-action"
                    onClick={() => {
                      setEditingId(editingId === category.id ? "" : category.id);
                      setEditImage(null);
                    }}
                    type="button"
                  >
                    Edit
                  </button>
                  <button
                    className="admin-text-link"
                    onClick={() => {
                      setConfirmDeleteId(
                        confirmDeleteId === category.id ? "" : category.id,
                      );
                      setConfirmDeactivateId("");
                    }}
                    type="button"
                  >
                    Delete
                  </button>
                </div>
                {editingId === category.id ? (
                  <form
                    className="admin-category-editor"
                    onSubmit={(event) => void updateCategory(category, event)}
                  >
                    <label className="account-field">
                      <span>Name</span>
                      <input className="account-input" defaultValue={formatCategoryDisplayName(category.name)} maxLength={100} name="name" required />
                    </label>
                    <label className="account-field">
                      <span>Description</span>
                      <textarea className="account-input" defaultValue={category.description} maxLength={1000} name="description" rows={2} />
                    </label>
                    <div className="admin-checks admin-checks--category-home">
                      <label>
                        <input
                          defaultChecked={category.showOnHome}
                          name="showOnHome"
                          type="checkbox"
                        />
                        Show on homepage
                      </label>
                    </div>
                    <label className="account-field">
                      <span>Replace image (optional)</span>
                      <input
                        accept="image/jpeg,image/png,image/webp"
                        className="account-input admin-file-input"
                        onChange={(event) => setEditImage(event.currentTarget.files?.[0] ?? null)}
                        type="file"
                      />
                    </label>
                    <div className="admin-category-actions">
                      <button className="admin-primary-action" disabled={busyId === category.id}>
                        {busyId === category.id ? "Saving…" : "Save category"}
                      </button>
                      <button className="admin-secondary-action" onClick={() => setEditingId("")} type="button">
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : null}
                {confirmDeactivateId === category.id ? (
                  <div className="admin-delete-confirm" role="group" aria-label={`Deactivate ${formatCategoryDisplayName(category.name)}`}>
                    <span>Deactivate this category? Its {category._count.products} products will be hidden from the store until reactivated.</span>
                    <button className="admin-row-action" disabled={busyId === category.id} onClick={() => void toggleCategory(category)} type="button">
                      Confirm deactivate
                    </button>
                    <button className="admin-secondary-action" onClick={() => setConfirmDeactivateId("")} type="button">
                      Keep active
                    </button>
                  </div>
                ) : null}
                {confirmDeleteId === category.id ? (
                  <div className="admin-delete-confirm" role="group" aria-label={`Delete ${formatCategoryDisplayName(category.name)}`}>
                    <span>Delete this category? It must have no assigned products.</span>
                    <button className="admin-row-action" disabled={busyId === category.id} onClick={() => void deleteCategory(category)} type="button">
                      Confirm delete
                    </button>
                    <button className="admin-secondary-action" onClick={() => setConfirmDeleteId("")} type="button">
                      Keep category
                    </button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        ) : categories.length ? (
          <StatusPanel
            className="status-panel--compact"
            description="Try another search or status filter."
            kicker="No matches"
            title="No categories match"
          />
        ) : (
          <StatusPanel
            className="status-panel--compact"
            description="Create a category before adding products to your catalogue."
            kicker="Catalogue"
            title="No categories yet"
          />
        )}
        <AdminPagination
          itemLabel="categories"
          onPageChange={setPage}
          onPageSizeChange={(nextPageSize) => {
            setPageSize(nextPageSize);
            setPage(1);
          }}
          page={currentPage}
          pageSize={pageSize}
          placement="navigation"
          total={visibleCategories.length}
        />
      </section>
    </div>
  );
}
