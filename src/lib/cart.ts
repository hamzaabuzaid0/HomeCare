"use client";
// The shopping cart, kept in the visitor's own browser (localStorage).
//
// It stores ONLY product slugs and quantities, never prices: prices in the browser could be edited
// by anyone, so the server always looks up the real price and stock when the order is placed.

import { useSyncExternalStore } from "react";

import { MAX_PER_ITEM } from "./cart-rules";

export { MAX_PER_ITEM };

export type CartLine = { slug: string; quantity: number };

const KEY = "homecare-cart-v1";
const EMPTY: CartLine[] = [];
const listeners = new Set<() => void>();
let cache: CartLine[] | null = null;

function read(): CartLine[] {
  if (cache) return cache;
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    // Never trust stored data blindly: someone could have edited it by hand
    cache = Array.isArray(parsed)
      ? parsed
          .filter((l): l is CartLine => typeof l?.slug === "string" && Number.isInteger(l?.quantity))
          .map((l) => ({ slug: l.slug, quantity: Math.min(Math.max(l.quantity, 1), MAX_PER_ITEM) }))
      : [];
  } catch {
    cache = [];
  }
  return cache;
}

function write(lines: CartLine[]) {
  cache = lines;
  localStorage.setItem(KEY, JSON.stringify(lines));
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Keep several open tabs in sync
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Read the cart inside a component; it re-renders when the cart changes. On the server the cart is empty. */
export function useCart(): CartLine[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export const cart = {
  add(slug: string, quantity = 1, max = MAX_PER_ITEM) {
    const lines = read();
    const existing = lines.find((l) => l.slug === slug);
    const limit = Math.min(MAX_PER_ITEM, max);
    if (existing) {
      write(lines.map((l) => (l.slug === slug ? { ...l, quantity: Math.min(l.quantity + quantity, limit) } : l)));
    } else {
      write([...lines, { slug, quantity: Math.min(quantity, limit) }]);
    }
  },
  setQuantity(slug: string, quantity: number) {
    if (quantity < 1) return cart.remove(slug);
    write(read().map((l) => (l.slug === slug ? { ...l, quantity: Math.min(quantity, MAX_PER_ITEM) } : l)));
  },
  remove(slug: string) {
    write(read().filter((l) => l.slug !== slug));
  },
  clear() {
    write([]);
  },
};
