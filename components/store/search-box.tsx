"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { StoreIcon } from "@/components/store/icons";
import { StoreImage } from "@/components/store/store-image";
import {
  getSafeLocalStorage,
  readVersionedStorage,
  removeStorageItem,
  writeVersionedStorage,
} from "@/lib/browser-storage";
import { extractErrorMessage, fetchWithTimeout } from "@/lib/fetch-client";
import type { SearchSuggestion } from "@/lib/site-search-types";
import { useStoreLanguage } from "@/components/store/language-provider";
import {
  formatPrice,
  getProductHref,
  type StoreCategory,
  type StoreProduct,
} from "@/lib/store-data";

const RECENT_SEARCHES_KEY = "morrow-recent-searches-v1";
const RECENT_SEARCHES_VERSION = 1;
const RECENT_SEARCHES_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_RECENT_SEARCHES = 6;
const subscribeToNothing = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

function isSearchHistory(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.every(
      (entry) =>
        typeof entry === "string" &&
        entry.trim().length > 0 &&
        entry.length <= 100,
    )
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

function saveRecentSearch(term: string): string[] {
  const clean = term.trim();
  if (!clean) return loadRecentSearches();
  const next = [
    clean,
    ...loadRecentSearches().filter(
      (existing) => existing.toLowerCase() !== clean.toLowerCase(),
    ),
  ].slice(0, MAX_RECENT_SEARCHES);
  writeVersionedStorage(
    getSafeLocalStorage(),
    RECENT_SEARCHES_KEY,
    RECENT_SEARCHES_VERSION,
    next,
  );
  return next;
}

export function SearchBox({ mobile = false }: { mobile?: boolean }) {
  const { t } = useStoreLanguage();
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<StoreProduct[]>([]);
  const [destinations, setDestinations] = useState<
    Exclude<SearchSuggestion, { type: "product" }>[]
  >([]);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [suggestionError, setSuggestionError] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [desktopOpen, setDesktopOpen] = useState(false);
  const portalReady = useSyncExternalStore(
    subscribeToNothing,
    getClientSnapshot,
    getServerSnapshot,
  );
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const mobilePanelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  useEffect(() => {
    if (!mobile || !mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    inputRef.current?.focus();
    const closeOnEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        setSearchOpen(false);
        setMobileOpen(false);
        setActiveIndex(-1);
        setDesktopOpen(false);
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [mobile, mobileOpen]);

  useEffect(() => {
    if (mobile) return;
    const focusSearch = (event: globalThis.KeyboardEvent) => {
      if (
        event.key === "/" &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey
      ) {
        const target = event.target as HTMLElement | null;
        if (target?.tagName === "INPUT" || target?.tagName === "TEXTAREA")
          return;
        event.preventDefault();
        setDesktopOpen(true);
        window.requestAnimationFrame(() => inputRef.current?.focus());
      }
    };
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, [mobile]);

  useEffect(() => {
    if (!mobile && desktopOpen) inputRef.current?.focus();
  }, [desktopOpen, mobile]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node) &&
        !mobilePanelRef.current?.contains(event.target as Node)
      ) {
        setSearchOpen(false);
        setActiveIndex(-1);
        if (!mobile) setDesktopOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [mobile]);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        setLoadingSuggestions(true);
        setSuggestionError("");
        const response = await fetchWithTimeout(
          `/api/search/suggestions?q=${encodeURIComponent(term)}`,
          { signal: controller.signal },
          8_000,
        );
        const body: unknown = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(
            extractErrorMessage(
              body,
              "Search suggestions are temporarily unavailable.",
            ),
          );
        }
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
        setSearchOpen(true);
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error("Could not load search suggestions.", error);
        setSuggestionError(
          error instanceof Error
            ? error.message
            : "Search suggestions are temporarily unavailable.",
        );
        setSuggestions([]);
        setDestinations([]);
        setActiveIndex(-1);
        setSearchOpen(true);
      } finally {
        if (!controller.signal.aborted) setLoadingSuggestions(false);
      }
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  function closeSearch() {
    setSearchOpen(false);
    setMobileOpen(false);
    setActiveIndex(-1);
    if (!mobile) setDesktopOpen(false);
  }

  function submitTerm(term: string) {
    const clean = term.trim();
    if (!clean) return;
    setRecentSearches(saveRecentSearch(clean));
    router.push(`/search?q=${encodeURIComponent(clean)}`);
    closeSearch();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mobile && !desktopOpen) {
      setDesktopOpen(true);
      return;
    }
    const trimmed = query.trim();
    if (trimmed.length >= 2 && activeIndex >= 0 && suggestions[activeIndex]) {
      const selected = suggestions[activeIndex];
      setRecentSearches(saveRecentSearch(trimmed));
      router.push(getProductHref(selected));
      closeSearch();
      return;
    }
    if (trimmed.length < 2 && activeIndex >= 0 && recentSearches[activeIndex]) {
      submitTerm(recentSearches[activeIndex]);
      return;
    }
    submitTerm(trimmed);
  }

  const showingRecent = query.trim().length < 2 && recentSearches.length > 0;
  const optionCount = showingRecent
    ? recentSearches.length
    : suggestions.length;

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setSearchOpen(false);
      setActiveIndex(-1);
      if (!mobile) setDesktopOpen(false);
      return;
    }
    if (!searchOpen || optionCount === 0) return;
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

  const listboxId = mobile
    ? "store-search-suggestions-mobile"
    : "store-search-suggestions";

  const form = (
    <form
      action="/search"
      className={`store-search ${mobile ? "store-search--mobile" : "store-search--desktop"}${desktopOpen ? " is-open" : ""}`}
      onSubmit={handleSubmit}
      role="search"
    >
      {mobile ? null : (
        <button
          aria-label={desktopOpen ? "Submit search" : "Open search"}
          className="icon-button store-search__trigger !min-h-9 !min-w-9"
          data-tooltip={desktopOpen ? "Submit search" : "Search"}
          onClick={() => {
            if (!desktopOpen) {
              setDesktopOpen(true);
              window.requestAnimationFrame(() => inputRef.current?.focus());
            }
          }}
          type={desktopOpen ? "submit" : "button"}
        >
          <StoreIcon name="search" size={17} />
        </button>
      )}
      <input
        aria-activedescendant={
          activeIndex >= 0 ? `${listboxId}-option-${activeIndex}` : undefined
        }
        aria-autocomplete="list"
        aria-controls={listboxId}
        aria-expanded={searchOpen}
        autoComplete="off"
        maxLength={100}
        name="q"
        onChange={(event) => {
          const nextQuery = event.target.value;
          setQuery(nextQuery);
          setActiveIndex(-1);
          if (nextQuery.trim().length < 2) {
            setSuggestions([]);
            setDestinations([]);
            setLoadingSuggestions(false);
            setSuggestionError("");
            const history = loadRecentSearches();
            setRecentSearches(history);
            setSearchOpen(history.length > 0);
          } else {
            setLoadingSuggestions(true);
            setSearchOpen(true);
          }
        }}
        onFocus={() => {
          if (query.trim().length >= 2) {
            setSearchOpen(true);
          } else {
            const history = loadRecentSearches();
            setRecentSearches(history);
            if (history.length > 0) setSearchOpen(true);
          }
        }}
        onKeyDown={handleKeyDown}
        placeholder={t("searchSite")}
        ref={inputRef}
        role="combobox"
        tabIndex={mobile || desktopOpen ? 0 : -1}
        type="search"
        value={query}
      />
      {mobile ? (
        <button
          aria-label={t("submitSearch")}
          className="icon-button !min-h-8 !min-w-8"
          data-tooltip={t("submitSearch")}
          type="submit"
        >
          <StoreIcon name="search" size={17} />
        </button>
      ) : null}
      {mobile ? (
        <button
          aria-label={t("closeSearch")}
          className="icon-button !min-h-11 !min-w-11"
          onClick={closeSearch}
          type="button"
        >
          <StoreIcon name="close" size={18} />
        </button>
      ) : null}
      {searchOpen ? (
        <div className="search-suggestions">
          {showingRecent ? (
            <>
              <div className="search-suggestions__header">
                <span>{t("recentSearches")}</span>
                <button
                  className="search-suggestions__clear"
                  onClick={() => {
                    removeStorageItem(
                      getSafeLocalStorage(),
                      RECENT_SEARCHES_KEY,
                    );
                    setRecentSearches([]);
                    setSearchOpen(false);
                  }}
                  type="button"
                >
                  {t("clear")}
                </button>
              </div>
              <ul id={listboxId} role="listbox">
                {recentSearches.map((term, index) => (
                  <li
                    aria-selected={activeIndex === index}
                    id={`${listboxId}-option-${index}`}
                    key={term}
                    role="option"
                  >
                    <Link
                      className={activeIndex === index ? "is-highlighted" : ""}
                      href={`/search?q=${encodeURIComponent(term)}`}
                      onClick={() => {
                        setRecentSearches(saveRecentSearch(term));
                        closeSearch();
                      }}
                    >
                      <span>{term}</span>
                      <span>Search</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          ) : loadingSuggestions ? (
            <p className="search-suggestions__empty" role="status">
              Searching…
            </p>
          ) : suggestions.length ? (
            <>
              <p className="search-suggestions__header">Products</p>
              <ul id={listboxId} role="listbox">
                {suggestions.map((product, index) => (
                <li
                  aria-selected={activeIndex === index}
                  id={`${listboxId}-option-${index}`}
                  key={product.id}
                  role="option"
                >
                  <Link
                    className={`search-suggestions__product-link${activeIndex === index ? " is-highlighted" : ""}`}
                    href={getProductHref(product)}
                    onClick={() => {
                      setRecentSearches(saveRecentSearch(query));
                      closeSearch();
                    }}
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
            </>
          ) : destinations.length ? null : (
            <p className="search-suggestions__empty">
              {suggestionError ||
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
                      onClick={() => {
                        setRecentSearches(saveRecentSearch(query));
                        closeSearch();
                      }}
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
                      <span aria-hidden="true" className="search-suggestions__arrow">
                        ↗
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {!showingRecent && query.trim().length >= 2 ? (
            <Link
              className="search-suggestions__view-all"
              href={`/search?q=${encodeURIComponent(query.trim())}`}
              onClick={() => {
                setRecentSearches(saveRecentSearch(query));
                closeSearch();
              }}
            >
              <span>
                View all results for <strong>“{query.trim()}”</strong>
              </span>
              <span aria-hidden="true">→</span>
            </Link>
          ) : null}
        </div>
      ) : null}
    </form>
  );

  const mobilePanel = mobileOpen ? (
    <div className="mobile-search__form" ref={mobilePanelRef}>
      {form}
    </div>
  ) : null;

  if (!mobile) {
    return <div ref={containerRef}>{form}</div>;
  }

  return (
    <div className="mobile-search" ref={containerRef}>
      <button
        aria-expanded={mobileOpen}
        aria-label={mobileOpen ? "Close search" : "Search the site"}
        className="icon-button xl:hidden"
        data-tooltip={mobileOpen ? "Close search" : "Search"}
        onClick={() => setMobileOpen((open) => !open)}
        type="button"
      >
        <StoreIcon name={mobileOpen ? "close" : "search"} />
      </button>
      {portalReady && mobilePanel
        ? createPortal(mobilePanel, document.body)
        : null}
    </div>
  );
}
