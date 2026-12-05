"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ProductGrid } from "@/components/store/product-grid";
import { extractErrorMessage, fetchWithRetry } from "@/lib/fetch-client";
import type { StoreProduct } from "@/lib/store-data";

type PriceRange = "all" | "under-1000" | "1000-2000" | "over-2000";
type SortOrder = "featured" | "price-low" | "price-high" | "newest" | "name";
const PAGE_SIZE = 24;

function parsePriceRange(value: string | null): PriceRange {
  if (
    value === "under-1000" ||
    value === "1000-2000" ||
    value === "over-2000"
  ) {
    return value;
  }
  return "all";
}

function parseSortOrder(value: string | null): SortOrder {
  if (
    value === "price-low" ||
    value === "price-high" ||
    value === "newest" ||
    value === "name"
  ) {
    return value;
  }
  return "featured";
}

export function CatalogControls({
  products,
  searchTerm = "",
  categorySlug,
}: {
  products: StoreProduct[];
  searchTerm?: string;
  categorySlug?: string;
}) {
  const searchParams = useSearchParams();
  const [sort, setSort] = useState<SortOrder>(() =>
    parseSortOrder(searchParams.get("sort")),
  );
  const [priceRange, setPriceRange] = useState<PriceRange>(() =>
    parsePriceRange(searchParams.get("price")),
  );
  const [inStockOnly, setInStockOnly] = useState(
    () => searchParams.get("inStock") === "1",
  );
  const [allProducts, setAllProducts] = useState(products);
  const [nextPage, setNextPage] = useState(
    products.length === PAGE_SIZE ? 2 : null,
  );
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState("");
  const sentinelRef = useRef<HTMLDivElement>(null);
  const loadingRef = useRef(false);

  useEffect(() => {
    function restoreFilters() {
      const params = new URLSearchParams(window.location.search);
      setSort(parseSortOrder(params.get("sort")));
      setPriceRange(parsePriceRange(params.get("price")));
      setInStockOnly(params.get("inStock") === "1");
    }

    window.addEventListener("popstate", restoreFilters);
    return () => window.removeEventListener("popstate", restoreFilters);
  }, []);

  const syncUrlParams = useCallback(
    (nextSort: SortOrder, nextPrice: PriceRange, nextInStock: boolean) => {
      if (typeof window === "undefined") return;
      const params = new URLSearchParams(window.location.search);
      if (nextSort === "featured") params.delete("sort");
      else params.set("sort", nextSort);
      if (nextPrice === "all") params.delete("price");
      else params.set("price", nextPrice);
      if (!nextInStock) params.delete("inStock");
      else params.set("inStock", "1");
      const query = params.toString();
      const target = query
        ? `${window.location.pathname}?${query}`
        : window.location.pathname;
      if (`${window.location.pathname}${window.location.search}` !== target) {
        window.history.pushState(null, "", target);
      }
    },
    [],
  );

  const loadNextPage = useCallback(async () => {
    if (nextPage === null || loadingRef.current) return;
    loadingRef.current = true;
    setLoadingMore(true);
    setLoadError("");
    try {
      const params = new URLSearchParams({
        page: String(nextPage),
        limit: String(PAGE_SIZE),
      });
      if (searchTerm) params.set("q", searchTerm);
      if (categorySlug) params.set("category", categorySlug);
      const response = await fetchWithRetry(`/api/products?${params.toString()}`);
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          extractErrorMessage(body, "Could not load more products."),
        );
      }
      if (
        typeof body !== "object" ||
        body === null ||
        !("products" in body) ||
        !Array.isArray(body.products) ||
        !("pagination" in body) ||
        typeof body.pagination !== "object" ||
        body.pagination === null ||
        !("pageCount" in body.pagination) ||
        typeof body.pagination.pageCount !== "number"
      ) {
        throw new Error("The catalogue response was not valid.");
      }
      const pageProducts = body.products as StoreProduct[];
      setAllProducts((current) => {
        const seen = new Set(current.map((item) => item.id));
        const additions = pageProducts.filter((item) => !seen.has(item.id));
        return [...current, ...additions];
      });
      setNextPage(
        nextPage < body.pagination.pageCount ? nextPage + 1 : null,
      );
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : "Could not load more products.",
      );
    } finally {
      loadingRef.current = false;
      setLoadingMore(false);
    }
  }, [categorySlug, nextPage, searchTerm]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || nextPage === null || loadingMore || loadError) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) void loadNextPage();
      },
      { rootMargin: "480px 0px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [loadError, loadNextPage, loadingMore, nextPage]);

  const hasActiveFilters =
    priceRange !== "all" || sort !== "featured" || inStockOnly;
  const activeFilterCount =
    Number(priceRange !== "all") +
    Number(sort !== "featured") +
    Number(inStockOnly);

  function clearFilters() {
    setSort("featured");
    setPriceRange("all");
    setInStockOnly(false);
    syncUrlParams("featured", "all", false);
  }

  const visibleProducts = useMemo(() => {
    const filtered = allProducts.filter((product) => {
      const price = product.pricePaise / 100;
      const matchesRange =
        priceRange === "all" ||
        (priceRange === "under-1000" && price < 1000) ||
        (priceRange === "1000-2000" && price >= 1000 && price <= 2000) ||
        (priceRange === "over-2000" && price > 2000);
      return matchesRange && (!inStockOnly || product.stock > 0);
    });

    return filtered.sort((a, b) => {
      if (sort === "price-low") return a.pricePaise - b.pricePaise;
      if (sort === "price-high") return b.pricePaise - a.pricePaise;
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "newest") return 0;
      return Number(b.featured) - Number(a.featured);
    });
  }, [allProducts, inStockOnly, priceRange, sort]);

  return (
    <div className="catalog-controls">
      <div aria-label="Filter and sort products" className="catalog-controls__bar">
        <div aria-label="Filter by price" className="catalog-controls__chips" role="group">
          {(
            [
              ["all", "Any price"],
              ["under-1000", "Under ₹1,000"],
              ["1000-2000", "₹1,000–₹2,000"],
              ["over-2000", "Over ₹2,000"],
            ] as const
          ).map(([value, label]) => (
            <button
              aria-pressed={priceRange === value}
              className="catalog-filter-chip"
              key={value}
              onClick={() => {
                setPriceRange(value);
                syncUrlParams(sort, value, inStockOnly);
              }}
              type="button"
            >
              {label}
            </button>
          ))}
          <button
            aria-pressed={inStockOnly}
            className="catalog-filter-chip"
            onClick={() => {
              const nextInStock = !inStockOnly;
              setInStockOnly(nextInStock);
              syncUrlParams(sort, priceRange, nextInStock);
            }}
            type="button"
          >
            In stock
          </button>
        </div>
        <label className="catalog-controls__sort">
          <span>Sort</span>
          <select
            onChange={(event) => {
              const nextSort = event.target.value as SortOrder;
              setSort(nextSort);
              syncUrlParams(nextSort, priceRange, inStockOnly);
            }}
            value={sort}
          >
            <option value="featured">Featured</option>
            <option value="newest">Newest</option>
            <option value="price-low">Price: low to high</option>
            <option value="price-high">Price: high to low</option>
            <option value="name">Name</option>
          </select>
        </label>
        {hasActiveFilters ? (
          <div className="catalog-controls__active">
            <span aria-live="polite" className="catalog-controls__badge">
              {activeFilterCount} active
            </span>
            <button
              className="catalog-controls__clear"
              onClick={clearFilters}
              type="button"
            >
              Clear
            </button>
          </div>
        ) : null}
        <p aria-live="polite" className="catalog-controls__count">
          {visibleProducts.length}{nextPage !== null ? "+" : ""}{" "}
          {visibleProducts.length === 1 && nextPage === null ? "item" : "items"}
          {searchTerm ? ` for “${searchTerm}”` : ""}
        </p>
      </div>
      {visibleProducts.length ? (
        <ProductGrid items={visibleProducts} />
      ) : (
        <ProductGrid
          emptyState={{
            kicker: "Catalogue",
            title: "No products match these filters",
            description:
              "Try a different price range, turn off the in-stock filter, or clear all filters.",
            action: { href: "/", label: "Browse the full collection" },
          }}
          items={[]}
        />
      )}
      {nextPage !== null ? (
        <div className="catalog-load-more" ref={sentinelRef}>
          {loadingMore ? (
            <p role="status">Loading more products…</p>
          ) : loadError ? (
            <>
              <p role="alert">{loadError}</p>
              <button onClick={() => void loadNextPage()} type="button">
                Try again
              </button>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
