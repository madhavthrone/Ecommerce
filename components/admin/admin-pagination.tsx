"use client";

export const ADMIN_PAGE_SIZES = [10, 25, 50, 100] as const;
export type AdminPageSize = (typeof ADMIN_PAGE_SIZES)[number];

export function AdminPagination({
  page,
  pageSize,
  total,
  itemLabel,
  onPageChange,
  onPageSizeChange,
  disabled = false,
  placement = "both",
}: {
  page: number;
  pageSize: AdminPageSize;
  total: number;
  itemLabel: string;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: AdminPageSize) => void;
  disabled?: boolean;
  placement?: "both" | "summary" | "navigation";
}) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = Math.min(page, pageCount);
  const firstItem = total ? (currentPage - 1) * pageSize + 1 : 0;
  const lastItem = Math.min(currentPage * pageSize, total);
  const pageNumbers = Array.from(
    new Set([1, currentPage - 1, currentPage, currentPage + 1, pageCount]),
  )
    .filter((pageNumber) => pageNumber >= 1 && pageNumber <= pageCount)
    .sort((left, right) => left - right);
  const pageItems: Array<number | "ellipsis"> = [];
  pageNumbers.forEach((pageNumber, index) => {
    const previous = pageNumbers[index - 1];
    if (previous !== undefined && pageNumber - previous > 1) {
      pageItems.push("ellipsis");
    }
    pageItems.push(pageNumber);
  });

  if (placement === "navigation" && pageCount <= 1) return null;

  return (
    <div className="admin-pagination-block">
      {placement !== "navigation" ? (
        <div aria-live="polite" className="admin-pagination-summary">
          <span>
            Showing {firstItem}–{lastItem} of {total} {itemLabel}
          </span>
          <label className="admin-page-size">
            <span>Rows per page</span>
            <select
              aria-label={`Rows per page for ${itemLabel}`}
              className="account-input"
              disabled={disabled}
              onChange={(event) => {
                const nextPageSize = ADMIN_PAGE_SIZES.find(
                  (size) => String(size) === event.currentTarget.value,
                );
                if (nextPageSize !== undefined) {
                  onPageSizeChange(nextPageSize);
                }
              }}
              value={pageSize}
            >
              {ADMIN_PAGE_SIZES.map((quantity) => (
                <option key={quantity} value={quantity}>
                  {quantity}
                </option>
              ))}
            </select>
          </label>
        </div>
      ) : null}
      {placement !== "summary" && pageCount > 1 ? (
        <nav
          aria-label={`${itemLabel} pagination`}
          className="admin-pagination"
        >
          <button
            className="admin-secondary-action"
            disabled={disabled || currentPage <= 1}
            onClick={() => onPageChange(currentPage - 1)}
            type="button"
          >
            Previous
          </button>
          <div className="admin-pagination__pages">
            {pageItems.map((item, index) =>
              item === "ellipsis" ? (
                <span
                  aria-hidden="true"
                  className="admin-pagination__ellipsis"
                  key={`ellipsis-${index}`}
                >
                  …
                </span>
              ) : (
                <button
                  aria-current={item === currentPage ? "page" : undefined}
                  aria-label={`Page ${item}`}
                  className="admin-pagination__page"
                  disabled={disabled}
                  key={item}
                  onClick={() => onPageChange(item)}
                  type="button"
                >
                  {item}
                </button>
              ),
            )}
          </div>
          <span className="admin-pagination__current">
            Page {currentPage} of {pageCount}
          </span>
          <button
            className="admin-secondary-action"
            disabled={disabled || currentPage >= pageCount}
            onClick={() => onPageChange(currentPage + 1)}
            type="button"
          >
            Next
          </button>
        </nav>
      ) : null}
    </div>
  );
}
