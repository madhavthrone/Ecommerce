"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  getSafeLocalStorage,
  readVersionedStorage,
  writeVersionedStorage,
} from "@/lib/browser-storage";
import type { StoreProduct } from "@/lib/store-data";

const CART_STORAGE_KEY = "morrow-cart-v1";
const CART_SCHEMA_VERSION = 1;
const CART_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const MAX_CART_LINE_QUANTITY = 10;

const EMPTY_CART: CartLine[] = [];
const cartListeners = new Set<() => void>();
let cachedCart: CartLine[] | undefined;

export type CartLine = {
  productId: string;
  productSlug?: string;
  productSku?: string;
  quantity: number;
  preview?: {
    name: string;
    image: string;
    categoryName: string;
  };
};

type CartContextValue = {
  items: CartLine[];
  itemCount: number;
  addItem: (
    product: StoreProduct,
    quantity?: number,
    options?: { openDrawer?: boolean; sourceElement?: HTMLElement },
  ) => boolean;
  setQuantity: (productId: string, quantity: number) => void;
  removeItem: (productId: string) => void;
  clearCart: () => void;
  drawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  drawerClosing: boolean;
  addedMessage: string;
};

const CartContext = createContext<CartContextValue | null>(null);

function isCartLine(value: unknown): value is CartLine {
  if (typeof value !== "object" || value === null) return false;
  const line = value as Record<string, unknown>;
  const preview = line.preview;
  return (
    typeof line.productId === "string" &&
    line.productId.trim().length > 0 &&
    (line.productSlug === undefined || typeof line.productSlug === "string") &&
    (line.productSku === undefined || typeof line.productSku === "string") &&
    (preview === undefined ||
      (typeof preview === "object" &&
        preview !== null &&
        "name" in preview &&
        "image" in preview &&
        "categoryName" in preview &&
        typeof preview.name === "string" &&
        typeof preview.image === "string" &&
        typeof preview.categoryName === "string")) &&
    typeof line.quantity === "number" &&
    Number.isInteger(line.quantity) &&
    line.quantity > 0 &&
    line.quantity <= MAX_CART_LINE_QUANTITY
  );
}

function isCartList(value: unknown): value is CartLine[] {
  return Array.isArray(value) && value.every(isCartLine);
}

function migrateLegacyCart(legacyValue: unknown): CartLine[] | null {
  if (!Array.isArray(legacyValue)) return null;
  return legacyValue
    .filter((entry): entry is CartLine => {
      if (typeof entry !== "object" || entry === null) return false;
      const line = entry as Record<string, unknown>;
      return (
        typeof line.productId === "string" &&
        typeof line.quantity === "number" &&
        Number.isInteger(line.quantity) &&
        line.quantity > 0
      );
    })
    .map((line) => ({
      ...line,
      quantity: Math.min(MAX_CART_LINE_QUANTITY, line.quantity),
    }))
    .filter(isCartLine);
}

function getCartSnapshot() {
  if (typeof window === "undefined") return EMPTY_CART;
  if (cachedCart) return cachedCart;

  const restored = readVersionedStorage(getSafeLocalStorage(), CART_STORAGE_KEY, {
    version: CART_SCHEMA_VERSION,
    ttlMs: CART_TTL_MS,
    validate: isCartList,
    migrateLegacy: migrateLegacyCart,
  });

  cachedCart = restored ?? EMPTY_CART;
  return cachedCart;
}

function notifyCartListeners() {
  cartListeners.forEach((listener) => listener());
}

function subscribeToCart(listener: () => void) {
  cartListeners.add(listener);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === CART_STORAGE_KEY || event.key === null) {
      cachedCart = undefined;
      notifyCartListeners();
    }
  };
  window.addEventListener("storage", handleStorage);

  return () => {
    cartListeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

function writeCart(next: CartLine[]) {
  const previous = getCartSnapshot();
  cachedCart = next;
  notifyCartListeners();
  const saved = writeVersionedStorage(
    getSafeLocalStorage(),
    CART_STORAGE_KEY,
    CART_SCHEMA_VERSION,
    next,
  );
  if (!saved) {
    cachedCart = previous;
    notifyCartListeners();
    return false;
  }
  return true;
}

function animateBeadTrail(sourceElement?: HTMLElement) {
  if (
    !sourceElement ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    return;
  }
  const cartIcon = document.querySelector<HTMLElement>(".cart-icon");
  if (!cartIcon) return;

  const source = sourceElement.getBoundingClientRect();
  const target = cartIcon.getBoundingClientRect();
  const startX = source.left + source.width / 2;
  const startY = source.top + source.height / 2;
  const deltaX = target.left + target.width / 2 - startX;
  const deltaY = target.top + target.height / 2 - startY;
  const trail = document.createElement("div");
  trail.className = "bead-trail";
  trail.setAttribute("aria-hidden", "true");

  for (let index = 0; index < 7; index += 1) {
    const bead = document.createElement("span");
    bead.className = "bead-trail__pearl";
    bead.style.left = `${startX}px`;
    bead.style.top = `${startY}px`;
    bead.style.setProperty("--bead-dx", `${deltaX + (index - 3) * 5}px`);
    bead.style.setProperty("--bead-dy", `${deltaY + (index % 2 ? 8 : -8)}px`);
    bead.style.animationDelay = `${index * 35}ms`;
    trail.append(bead);
  }

  document.body.append(trail);
  window.setTimeout(() => trail.remove(), 1000);
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerClosing, setDrawerClosing] = useState(false);
  const [message, setMessage] = useState("");
  const [addedMessage, setAddedMessage] = useState("");
  const drawerCloseTimer = useRef<number | null>(null);
  const openDrawer = useCallback(() => {
    if (drawerCloseTimer.current !== null) {
      window.clearTimeout(drawerCloseTimer.current);
      drawerCloseTimer.current = null;
    }
    setDrawerClosing(false);
    setDrawerOpen(true);
  }, []);
  const closeDrawer = useCallback(() => {
    if (!drawerOpen || drawerClosing) return;
    setDrawerClosing(true);
    drawerCloseTimer.current = window.setTimeout(() => {
      setDrawerOpen(false);
      setDrawerClosing(false);
      drawerCloseTimer.current = null;
    }, 280);
  }, [drawerClosing, drawerOpen]);
  const dismissMessage = useCallback(() => setMessage(""), []);
  useEffect(() => {
    if (!addedMessage) return;
    const timeout = window.setTimeout(() => setAddedMessage(""), 2600);
    return () => window.clearTimeout(timeout);
  }, [addedMessage]);
  useEffect(
    () => () => {
      if (drawerCloseTimer.current !== null) {
        window.clearTimeout(drawerCloseTimer.current);
      }
    },
    [],
  );
  const items = useSyncExternalStore(
    subscribeToCart,
    getCartSnapshot,
    () => EMPTY_CART,
  );

  const addItem = useCallback((
    product: StoreProduct,
    quantity = 1,
    options: { openDrawer?: boolean; sourceElement?: HTMLElement } = {},
  ) => {
    const productId = product.id;
    if (!Number.isInteger(quantity) || quantity < 1) {
      setMessage("Quantity must be at least 1.");
      return false;
    }
    if (product.stock < 1) {
      setMessage(`${product.name} is currently unavailable.`);
      return false;
    }

    const current = getCartSnapshot();
    const currentLine = current.find((line) => line.productId === productId);
    const maxAllowed = Math.min(product.stock, MAX_CART_LINE_QUANTITY);
    const currentQty = currentLine?.quantity ?? 0;

    if (currentQty >= maxAllowed) {
      setMessage(`Quantity limit reached for ${product.name}.`);
      return false;
    }

    const nextQuantity = Math.min(maxAllowed, currentQty + quantity);
    const next = currentLine
      ? current.map((line) =>
          line.productId === productId
            ? {
                ...line,
                productSlug: product.slug,
                productSku: product.sku,
                quantity: nextQuantity,
                preview: {
                  name: product.name,
                  image: product.image,
                  categoryName: product.categoryName,
                },
              }
            : line,
        )
      : [
          ...current,
          {
            productId,
            productSlug: product.slug,
            productSku: product.sku,
            quantity: nextQuantity,
            preview: {
              name: product.name,
              image: product.image,
              categoryName: product.categoryName,
            },
          },
        ];
    if (!writeCart(next)) {
      setMessage("Your bag could not be saved in this browser. Changes were undone.");
      setAddedMessage("");
      return false;
    }
    setMessage("");
    setAddedMessage(`${product.name} added to your bag`);
    animateBeadTrail(options.sourceElement);
    setDrawerOpen(options.openDrawer === true);
    return true;
  }, []);

  const setQuantity = useCallback((productId: string, quantity: number) => {
    if (!Number.isInteger(quantity)) {
      setMessage("Cart quantity must be a whole number.");
      return;
    }

    const current = getCartSnapshot();
    if (quantity <= 0) {
      if (!writeCart(current.filter((line) => line.productId !== productId))) {
        setMessage("Your bag could not be saved in this browser. Changes were undone.");
      } else {
        setMessage("");
      }
      return;
    }

    const clamped = Math.min(quantity, MAX_CART_LINE_QUANTITY);
    if (
      !writeCart(
        current.map((line) =>
          line.productId === productId ? { ...line, quantity: clamped } : line,
        ),
      )
    ) {
      setMessage("Your bag could not be saved in this browser. Changes were undone.");
    } else if (quantity > MAX_CART_LINE_QUANTITY) {
      setMessage("Quantity limit reached for this item.");
    } else {
      setMessage("");
    }
  }, []);

  const removeItem = useCallback((productId: string) => {
    if (!writeCart(getCartSnapshot().filter((line) => line.productId !== productId))) {
      setMessage("Your bag could not be saved in this browser. Changes were undone.");
    } else {
      setMessage("");
    }
  }, []);

  const clearCart = useCallback(() => {
    if (!writeCart([])) {
      setMessage("Your bag could not be cleared in this browser.");
    } else {
      setMessage("");
    }
  }, []);

  const value = useMemo(
    () => ({
      items,
      itemCount: items.reduce((total, item) => total + item.quantity, 0),
      addItem,
      setQuantity,
      removeItem,
      clearCart,
      drawerOpen,
      openDrawer,
      closeDrawer,
      drawerClosing,
      addedMessage,
      message,
      dismissMessage,
    }),
    [
      addItem,
      addedMessage,
      clearCart,
      closeDrawer,
      drawerClosing,
      dismissMessage,
      drawerOpen,
      items,
      message,
      openDrawer,
      removeItem,
      setQuantity,
    ],
  );

  return (
    <CartContext.Provider value={value}>
      {children}
      {message ? (
        <div className="store-feedback" role="alert">
          <span>{message}</span>
          <button
            aria-label="Dismiss bag message"
            className="store-feedback__close"
            onClick={() => setMessage("")}
            type="button"
          >
            ×
          </button>
        </div>
      ) : null}
      {addedMessage ? (
        <div aria-live="polite" className="bag-added-overlay" role="status">
          <span aria-hidden="true" className="bag-added-overlay__icon">
            <svg viewBox="0 0 48 48" fill="none">
              <path d="M12 17h24l3 25H9l3-25Z" />
              <path d="M18 19v-5a6 6 0 0 1 12 0v5" />
              <path className="bag-added-overlay__check" d="m18 29 4 4 9-10" />
            </svg>
          </span>
          <span>{addedMessage}</span>
        </div>
      ) : null}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within CartProvider.");
  }
  return context;
}
