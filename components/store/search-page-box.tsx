"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { StoreIcon } from "@/components/store/icons";
import { StoreImage } from "@/components/store/store-image";
import type { SearchSuggestion } from "@/lib/site-search-types";
import {
  getSafeLocalStorage,
  readVersionedStorage,
  removeStorageItem,
  writeVersionedStorage,
} from "@/lib/browser-storage";
import { extractErrorMessage, fetchWithTimeout } from "@/lib/fetch-client";
import {
  formatPrice,
  getProductHref,
  type StoreCategory,
  type StoreProduct,
} from "@/lib/store-data";

const RECENT_SEARCHES_KEY = "morrow-recent-searches-v1";
const RECENT_SEARCHES_VERSION = 1;
const RECENT_SEARCHES_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function isSearchHistory(value: unknown): value is string[] {
  return (
    Array.isArray(value) && value.every((entry) => typeof entry === "string")
  );
}

function loadRecentSearches(): string[] {
  return (
    readVersionedStorage(getSafeLocalStorage(), RECENT_SEARCHES_KEY, {
      version: RECENT_SEARCHES_VERSION,
      ttlMs: RECENT_SEARCHES_TTL_MS,
      validate: isSearchHistory,
    }) ?? []
  );
}

export function SearchPageBox({
  initialQuery = "",
}: {
  initialQuery?: string;
}) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState(initialQuery);
  const [suggestions, setSuggestions] = useState<StoreProduct[]>([]);
  const [destinations, setDestinations] = useState<
    Exclude<SearchSuggestion, { type: "product" }>[]
  >([]);
  const [recentSearches, setRecentSearches] =
    useState<string[]>(loadRecentSearches);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        setLoading(true);
        setError("");
        setOpen(true);
        const response = await fetchWithTimeout(
          `/api/search/suggestions?q=${encodeURIComponent(term)}`,
          { signal: controller.signal },
          8_000,
        );
        const body: unknown = await response.json().catch(() => null);
        if (!response.ok)
          throw new Error(
            extractErrorMessage(
              body,
              "Search suggestions are temporarily unavailable.",
            ),
          );
        if (
          typeof body !== "object" ||
          body === null ||
          !("products" in body) ||
          !Array.isArray(body.products) ||
          !("categories" in body) ||
          !Array.isArray(body.categories) ||
          !("pages" in body) ||
          !Array.isArray(body.pages)
        ) {
          throw new Error("Search suggestions could not be loaded.");
        }
        setSuggestions(body.products as StoreProduct[]);
        setDestinations([
          ...(body.categories as StoreCategory[]).map((category) => ({
            type: "category" as const,
            href: `/category/${encodeURIComponent(category.slug)}`,
            title: category.name,
            description: category.description || "Browse this collection.",
            category,
          })),
          ...(body.pages as Extract<SearchSuggestion, { type: "page" }>[]),
        ]);
        setActiveIndex(-1);
      } catch (suggestionError) {
        if (controller.signal.aborted) return;
        setError(
          suggestionError instanceof Error
            ? suggestionError.message
            : "Search suggestions are temporarily unavailable.",
        );
        setSuggestions([]);
        setDestinations([]);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, recentSearches.length]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  function saveRecent(term: string) {
    const clean = term.trim();
    if (!clean) return;
    const next = [
      clean,
      ...recentSearches.filter(
        (entry) => entry.toLowerCase() !== clean.toLowerCase(),
      ),
    ].slice(0, 6);
    writeVersionedStorage(
      getSafeLocalStorage(),
      RECENT_SEARCHES_KEY,
      RECENT_SEARCHES_VERSION,
      next,
    );
    setRecentSearches(next);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clean = query.trim();
    if (!clean) return;
    saveRecent(clean);
    setOpen(false);
    router.push(`/search?q=${encodeURIComponent(clean)}`);
  }

  const showingRecent = query.trim().length < 2 && recentSearches.length > 0;
  const optionCount = showingRecent
    ? recentSearches.length
    : suggestions.length;

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setOpen(false);
      setActiveIndex(-1);
      return;
    }
    if (!open || optionCount === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((current) => (current + 1) % optionCount);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((current) =>
        current <= 0 ? optionCount - 1 : current - 1,
      );
    }
  }

  return (
    <div className="search-page-box" ref={containerRef}>
      <form
        action="/search"
        role="search"
        className="search-page-box__form"
        onSubmit={submit}
      >
        <label className="sr-only" htmlFor="catalogue-search">
          Search the site
        </label>
        <input
          id="catalogue-search"
          name="q"
          type="search"
          value={query}
          maxLength={100}
          autoComplete="off"
          placeholder="Search products, collections, or pages"
          onChange={(event) => {
            const nextQuery = event.target.value;
            setQuery(nextQuery);
            setActiveIndex(-1);
            if (nextQuery.trim().length < 2) {
              setSuggestions([]);
              setDestinations([]);
              setLoading(false);
              setError("");
              setOpen(recentSearches.length > 0);
            } else {
              setOpen(true);
            }
          }}
          onFocus={() =>
            setOpen(query.trim().length >= 2 || recentSearches.length > 0)
          }
          onKeyDown={handleKeyDown}
        />
        <button type="submit">
          <StoreIcon name="search" size={17} />
          <span>Search</span>
        </button>
      </form>

      {open ? (
        <div className="search-suggestions">
          {showingRecent ? (
            <>
              <div className="search-suggestions__header">
                <span>Recent searches</span>
                <button
                  type="button"
                  className="search-suggestions__clear"
                  onClick={() => {
                    removeStorageItem(
                      getSafeLocalStorage(),
                      RECENT_SEARCHES_KEY,
                    );
                    setRecentSearches([]);
                    setOpen(false);
                  }}
                >
                  Clear
                </button>
              </div>
              <ul role="listbox">
                {recentSearches.map((term, index) => (
                  <li
                    key={term}
                    role="option"
                    aria-selected={activeIndex === index}
                  >
                    <Link
                      href={`/search?q=${encodeURIComponent(term)}`}
                      className={activeIndex === index ? "is-highlighted" : ""}
                      onClick={() => saveRecent(term)}
                    >
                      <span>{term}</span>
                      <span>Search</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          ) : loading ? (
            <p className="search-suggestions__empty" role="status">
              Searching...
            </p>
          ) : suggestions.length ? (
            <>
              <p className="search-suggestions__header">Products</p>
              <ul role="listbox">
                {suggestions.map((product, index) => (
                  <li
                    key={product.id}
                    role="option"
                    aria-selected={activeIndex === index}
                  >
                    <Link
                      className={`search-suggestions__product-link${activeIndex === index ? " is-highlighted" : ""}`}
                      href={getProductHref(product)}
                      onClick={() => saveRecent(query)}
                    >
                      <span
                        aria-hidden="true"
                        className="search-suggestions__image"
                      >
                        <StoreImage
                          alt=""
                          fill
                          sizes="52px"
                          src={product.image}
                        />
                      </span>
                      <div className="search-suggestions__product-copy">
                        <span className="search-suggestions__product-name">
                          {product.name}
                        </span>
                        <span className="search-suggestions__product-meta">
                          {product.categoryName} ·{" "}
                          {formatPrice(product.pricePaise)}
                        </span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
              <Link
                className="search-suggestions__view-all"
                href={`/search?q=${encodeURIComponent(query.trim())}`}
                onClick={() => saveRecent(query)}
              >
                <span>
                  View all results for <strong>“{query.trim()}”</strong>
                </span>
                <span aria-hidden="true">→</span>
              </Link>
            </>
          ) : destinations.length ? null : (
            <p className="search-suggestions__empty">
              {error ||
                "No suggestions found. Press Enter to view search results."}
            </p>
          )}
          {destinations.length ? (
            <div className="search-suggestions__destinations">
              <p className="search-suggestions__header">Explore the site</p>
              <ul>
                {destinations.map((destination) => (
                  <li key={`${destination.type}:${destination.href}`}>
                    <Link
                      className="search-suggestions__destination-link"
                      href={destination.href}
                      onClick={() => saveRecent(query)}
                    >
                      <span className="search-suggestions__destination-kind">
                        {destination.type === "category"
                          ? "Collection"
                          : destination.kind}
                      </span>
                      <span className="search-suggestions__destination-copy">
                        <span className="search-suggestions__product-name">
                          {destination.title}
                        </span>
                        <span className="search-suggestions__product-meta">
                          {destination.description}
                        </span>
                      </span>
                      <span
                        aria-hidden="true"
                        className="search-suggestions__arrow"
                      >
                        ↗
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
