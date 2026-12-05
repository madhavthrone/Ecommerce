"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  getSafeLocalStorage,
  readVersionedStorage,
  writeVersionedStorage,
} from "@/lib/browser-storage";

const RECENTLY_VIEWED_KEY = "morrow-recently-viewed-v1";
const RECENTLY_VIEWED_VERSION = 1;
const RECENTLY_VIEWED_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const EMPTY_SLUGS: string[] = [];
const listeners = new Set<() => void>();
let cachedSlugs: string[] | undefined;

type RecentlyViewedContextValue = {
  slugs: string[];
  recordViewed: (slug: string) => void;
};

const RecentlyViewedContext =
  createContext<RecentlyViewedContextValue | null>(null);

function isSlugList(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.every((item) => typeof item === "string" && item.length <= 120)
  );
}

function migrateLegacySlugs(legacy: unknown): string[] | null {
  if (!Array.isArray(legacy)) return null;
  return legacy
    .filter(
      (value): value is string =>
        typeof value === "string" && value.length <= 120,
    )
    .slice(0, 8);
}

function getSnapshot(): string[] {
  if (typeof window === "undefined") return EMPTY_SLUGS;
  if (cachedSlugs) return cachedSlugs;

  const restored = readVersionedStorage(
    getSafeLocalStorage(),
    RECENTLY_VIEWED_KEY,
    {
      version: RECENTLY_VIEWED_VERSION,
      ttlMs: RECENTLY_VIEWED_TTL_MS,
      validate: isSlugList,
      migrateLegacy: migrateLegacySlugs,
    },
  );
  cachedSlugs = restored ? restored.slice(0, 8) : EMPTY_SLUGS;
  return cachedSlugs;
}

function notifyListeners() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === RECENTLY_VIEWED_KEY || event.key === null) {
      cachedSlugs = undefined;
      notifyListeners();
    }
  };
  window.addEventListener("storage", handleStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

export function RecentlyViewedProvider({
  children,
}: {
  children: ReactNode;
}) {
  const slugs = useSyncExternalStore(
    subscribe,
    getSnapshot,
    () => EMPTY_SLUGS,
  );

  const recordViewed = useCallback((slug: string) => {
    const current = getSnapshot();
    if (current[0] === slug) return;
    const next = [slug, ...current.filter((item) => item !== slug)].slice(0, 8);
    cachedSlugs = next;
    notifyListeners();
    writeVersionedStorage(
      getSafeLocalStorage(),
      RECENTLY_VIEWED_KEY,
      RECENTLY_VIEWED_VERSION,
      next,
    );
  }, []);

  const value = useMemo(() => ({ slugs, recordViewed }), [recordViewed, slugs]);
  return (
    <RecentlyViewedContext.Provider value={value}>
      {children}
    </RecentlyViewedContext.Provider>
  );
}

export function useRecentlyViewed() {
  const context = useContext(RecentlyViewedContext);
  if (!context) {
    throw new Error(
      "useRecentlyViewed must be used within RecentlyViewedProvider.",
    );
  }
  return context;
}
