"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
} from "react";

export type CartLine = {
  productId: string;
  slug: string;
  name: string;
  price: number;
  imageUrl: string | null;
  stock: number;
  quantity: number;
};

type AddItemInput = Omit<CartLine, "quantity"> & { quantity?: number };

type CartContextValue = {
  items: CartLine[];
  count: number;
  subtotal: number;
  hydrated: boolean;
  addItem: (item: AddItemInput) => void;
  removeItem: (productId: string) => void;
  setQuantity: (productId: string, quantity: number) => void;
  clear: () => void;
};

const STORAGE_KEY = "shopwave_cart_v1";
const SERVER_SNAPSHOT: CartLine[] = [];

const CartContext = createContext<CartContextValue | null>(null);

/**
 * The cart lives in localStorage, which makes it an external store rather than
 * React state. useSyncExternalStore keeps every consumer (header badge, cart
 * page, checkout) in sync, survives tab switches and avoids hydration errors.
 */
const listeners = new Set<() => void>();
let snapshot: CartLine[] | null = null;

function readStorage(): CartLine[] {
  if (typeof window === "undefined") return SERVER_SNAPSHOT;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return SERVER_SNAPSHOT;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return SERVER_SNAPSHOT;
    return parsed.filter(
      (line): line is CartLine =>
        typeof line === "object" &&
        line !== null &&
        typeof (line as CartLine).productId === "string" &&
        typeof (line as CartLine).price === "number" &&
        typeof (line as CartLine).quantity === "number",
    );
  } catch {
    return SERVER_SNAPSHOT;
  }
}

function getSnapshot() {
  if (snapshot === null) snapshot = readStorage();
  return snapshot;
}

function getServerSnapshot() {
  return SERVER_SNAPSHOT;
}

function subscribe(listener: () => void) {
  listeners.add(listener);

  function onStorage(event: StorageEvent) {
    if (event.key !== STORAGE_KEY) return;
    snapshot = readStorage();
    listeners.forEach((notify) => notify());
  }

  window.addEventListener("storage", onStorage);

  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function commit(next: CartLine[]) {
  snapshot = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage can be unavailable in private mode; keep the in-memory cart.
  }
  listeners.forEach((notify) => notify());
}

const subscribeHydration = () => () => {};
const getHydrated = () => true;
const getHydratedOnServer = () => false;

export function CartProvider({ children }: { children: React.ReactNode }) {
  const items = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const hydrated = useSyncExternalStore(
    subscribeHydration,
    getHydrated,
    getHydratedOnServer,
  );

  const addItem = useCallback((item: AddItemInput) => {
    const current = getSnapshot();
    const existing = current.find((line) => line.productId === item.productId);
    const requested = item.quantity ?? 1;

    if (existing) {
      const nextQuantity = Math.min(
        existing.quantity + requested,
        Math.max(item.stock, 1),
      );
      commit(
        current.map((line) =>
          line.productId === item.productId ? { ...line, quantity: nextQuantity } : line,
        ),
      );
      return;
    }

    commit([
      ...current,
      {
        productId: item.productId,
        slug: item.slug,
        name: item.name,
        price: item.price,
        imageUrl: item.imageUrl,
        stock: item.stock,
        quantity: Math.min(requested, Math.max(item.stock, 1)),
      },
    ]);
  }, []);

  const removeItem = useCallback((productId: string) => {
    commit(getSnapshot().filter((line) => line.productId !== productId));
  }, []);

  const setQuantity = useCallback((productId: string, quantity: number) => {
    commit(
      getSnapshot()
        .map((line) =>
          line.productId === productId
            ? { ...line, quantity: Math.min(Math.max(quantity, 0), Math.max(line.stock, 1)) }
            : line,
        )
        .filter((line) => line.quantity > 0),
    );
  }, []);

  const clear = useCallback(() => commit([]), []);

  const value = useMemo<CartContextValue>(() => {
    const count = items.reduce((sum, line) => sum + line.quantity, 0);
    const subtotal = items.reduce((sum, line) => sum + line.price * line.quantity, 0);
    return { items, count, subtotal, hydrated, addItem, removeItem, setQuantity, clear };
  }, [items, hydrated, addItem, removeItem, setQuantity, clear]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used inside a CartProvider.");
  return context;
}
