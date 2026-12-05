"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { StoreProduct } from "@/lib/store-data";
import { authClient } from "@/lib/auth-client";
import {
  extractErrorMessage,
  fetchWithRetry,
  fetchWithTimeout,
} from "@/lib/fetch-client";
import {
  getSafeLocalStorage,
  readVersionedStorage,
  removeStorageItem,
  writeVersionedStorage,
} from "@/lib/browser-storage";

type WishlistStatus = "loading" | "ready" | "unavailable";
const GUEST_WISHLIST_STORAGE_KEY = "morrow-guest-wishlist-v1";
const GUEST_WISHLIST_SCHEMA_VERSION = 1;
const GUEST_WISHLIST_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_GUEST_WISHLIST_ITEMS = 100;

function isStoreProduct(value: unknown): value is StoreProduct {
  if (typeof value !== "object" || value === null) return false;
  const product = value as Record<string, unknown>;
  return (
    typeof product.id === "string" &&
    typeof product.name === "string" &&
    typeof product.slug === "string" &&
    typeof product.categorySlug === "string" &&
    typeof product.categoryName === "string" &&
    typeof product.description === "string" &&
    typeof product.pricePaise === "number" &&
    Number.isInteger(product.pricePaise) &&
    typeof product.stock === "number" &&
    Number.isInteger(product.stock) &&
    typeof product.image === "string" &&
    typeof product.imageAlt === "string" &&
    typeof product.featured === "boolean" &&
    (product.images === undefined ||
      (Array.isArray(product.images) &&
        product.images.every(
          (image) =>
            typeof image === "object" &&
            image !== null &&
            "url" in image &&
            "altText" in image &&
            typeof image.url === "string" &&
            typeof image.altText === "string",
        )))
  );
}

function isStoreProductList(value: unknown): value is StoreProduct[] {
  return (
    Array.isArray(value) &&
    value.length <= MAX_GUEST_WISHLIST_ITEMS &&
    value.every(isStoreProduct)
  );
}

const EMPTY_GUEST_WISHLIST: StoreProduct[] = [];
const guestWishlistListeners = new Set<() => void>();
let cachedGuestWishlist: StoreProduct[] | undefined;

function getGuestWishlistSnapshot() {
  if (typeof window === "undefined") return EMPTY_GUEST_WISHLIST;
  if (cachedGuestWishlist) return cachedGuestWishlist;
  cachedGuestWishlist =
    readVersionedStorage(getSafeLocalStorage(), GUEST_WISHLIST_STORAGE_KEY, {
      version: GUEST_WISHLIST_SCHEMA_VERSION,
      ttlMs: GUEST_WISHLIST_TTL_MS,
      validate: isStoreProductList,
    }) ?? EMPTY_GUEST_WISHLIST;
  return cachedGuestWishlist;
}

function subscribeToGuestWishlist(listener: () => void) {
  guestWishlistListeners.add(listener);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === GUEST_WISHLIST_STORAGE_KEY || event.key === null) {
      cachedGuestWishlist = undefined;
      guestWishlistListeners.forEach((notify) => notify());
    }
  };
  window.addEventListener("storage", handleStorage);

  return () => {
    guestWishlistListeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

function writeGuestWishlist(next: StoreProduct[]) {
  const previous = getGuestWishlistSnapshot();
  cachedGuestWishlist = next;
  guestWishlistListeners.forEach((notify) => notify());
  const saved = writeVersionedStorage(
    getSafeLocalStorage(),
    GUEST_WISHLIST_STORAGE_KEY,
    GUEST_WISHLIST_SCHEMA_VERSION,
    next,
  );
  if (!saved) {
    cachedGuestWishlist = previous;
    guestWishlistListeners.forEach((notify) => notify());
    return false;
  }
  return true;
}

function clearGuestWishlist() {
  removeStorageItem(getSafeLocalStorage(), GUEST_WISHLIST_STORAGE_KEY);
  cachedGuestWishlist = EMPTY_GUEST_WISHLIST;
  guestWishlistListeners.forEach((notify) => notify());
}

type WishlistContextValue = {
  products: StoreProduct[];
  status: WishlistStatus;
  message: string;
  dismissMessage: () => void;
  toggleProduct: (product: StoreProduct) => Promise<void>;
};

const WishlistContext = createContext<WishlistContextValue | null>(null);

export function WishlistProvider({ children }: { children: ReactNode }) {
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const [accountProducts, setAccountProducts] = useState<StoreProduct[]>([]);
  const guestProducts = useSyncExternalStore(
    subscribeToGuestWishlist,
    getGuestWishlistSnapshot,
    () => EMPTY_GUEST_WISHLIST,
  );
  const [storedStatus, setStoredStatus] =
    useState<Exclude<WishlistStatus, "loading" | "signed-out">>("unavailable");
  const [loadedUserId, setLoadedUserId] = useState("");
  const [message, setMessage] = useState("");
  const pendingProductIds = useRef(new Set<string>());
  const userId = session?.user?.id;

  useEffect(() => {
    if (sessionPending || !userId) return;
    const signedInUserId = userId;

    const controller = new AbortController();

    async function loadWishlist() {
      try {
        const guestProducts =
          readVersionedStorage(
            getSafeLocalStorage(),
            GUEST_WISHLIST_STORAGE_KEY,
            {
              version: GUEST_WISHLIST_SCHEMA_VERSION,
              ttlMs: GUEST_WISHLIST_TTL_MS,
              validate: isStoreProductList,
            },
          ) ?? [];
        if (guestProducts.length) {
          const syncResponse = await fetchWithRetry("/api/wishlist/sync", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              productIds: guestProducts.map((product) => product.id),
            }),
            signal: controller.signal,
          });
          const syncBody: unknown = await syncResponse.json().catch(() => null);
          if (!syncResponse.ok) {
            throw new Error(
              extractErrorMessage(syncBody, "Could not merge your guest wishlist."),
            );
          }
        }

        const response = await fetchWithRetry("/api/wishlist", {
          signal: controller.signal,
          cache: "no-store",
        });
        const body: unknown = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(extractErrorMessage(body, "Could not load your wishlist."));
        }
        if (
          typeof body !== "object" ||
          body === null ||
          !("products" in body) ||
          !isStoreProductList(body.products)
        ) {
          throw new Error("The wishlist response was not valid.");
        }
        setAccountProducts(body.products);
        clearGuestWishlist();
        setLoadedUserId(signedInUserId);
        setStoredStatus("ready");
      } catch (error) {
        if (controller.signal.aborted) return;
        setAccountProducts([]);
        setLoadedUserId(signedInUserId);
        setStoredStatus("unavailable");
        setMessage(
          error instanceof Error ? error.message : "Could not load your wishlist.",
        );
      }
    }

    void loadWishlist();
    return () => controller.abort();
  }, [sessionPending, userId]);

  const status: WishlistStatus = sessionPending
    ? "loading"
    : !session?.user
      ? "ready"
      : loadedUserId === session.user.id
        ? storedStatus
        : "loading";

  const toggleProduct = useCallback(
    async (product: StoreProduct) => {
      if (!session?.user) {
        if (pendingProductIds.current.has(product.id)) return;
        const saved = guestProducts.some((item) => item.id === product.id);
        const next = saved
          ? guestProducts.filter((item) => item.id !== product.id)
          : [product, ...guestProducts.filter((item) => item.id !== product.id)];
        if (next.length > MAX_GUEST_WISHLIST_ITEMS) {
          setMessage(
            `Guest wishlists can hold up to ${MAX_GUEST_WISHLIST_ITEMS} items. Sign in to save more.`,
          );
          return;
        }
        setMessage("");
        const savedLocally = writeGuestWishlist(next);
        if (!savedLocally) {
          setMessage(
            "Your wishlist could not be saved in this browser. Changes were undone.",
          );
        }
        return;
      }
      if (pendingProductIds.current.has(product.id)) return;
      pendingProductIds.current.add(product.id);

      const saved = accountProducts.some((item) => item.id === product.id);
      const previousIndex = accountProducts.findIndex((item) => item.id === product.id);
      setAccountProducts((current) =>
        saved
          ? current.filter((item) => item.id !== product.id)
          : [product, ...current.filter((item) => item.id !== product.id)],
      );
      setMessage("");
      try {
        const response = saved
          ? await fetchWithTimeout(
              `/api/wishlist/${encodeURIComponent(product.id)}`,
              { method: "DELETE" },
            )
          : await fetchWithTimeout("/api/wishlist", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ productId: product.id }),
            });
        const body: unknown = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(extractErrorMessage(body, "Could not update your wishlist."));
        }
      } catch (error) {
        setAccountProducts((current) => {
          if (!saved) return current.filter((item) => item.id !== product.id);
          if (current.some((item) => item.id === product.id)) return current;
          const restored = [...current];
          restored.splice(Math.min(previousIndex, restored.length), 0, product);
          return restored;
        });
        setMessage(
          error instanceof Error
            ? error.message
            : "Could not update your wishlist.",
        );
      } finally {
        pendingProductIds.current.delete(product.id);
      }
    },
    [accountProducts, guestProducts, session?.user],
  );

  const value: WishlistContextValue = {
    products: session?.user
      ? loadedUserId === session.user.id
        ? accountProducts
        : []
      : guestProducts,
    status,
    message,
    dismissMessage: () => setMessage(""),
    toggleProduct,
  };

  return (
    <WishlistContext.Provider value={value}>
      {children}
      {message ? (
        <div className="store-feedback" role="alert">
          <span>{message}</span>
          <button
            aria-label="Dismiss wishlist message"
            className="store-feedback__close"
            onClick={() => setMessage("")}
            type="button"
          >
            ×
          </button>
        </div>
      ) : null}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const context = useContext(WishlistContext);
  if (!context) {
    throw new Error("useWishlist must be used within WishlistProvider.");
  }
  return context;
}
