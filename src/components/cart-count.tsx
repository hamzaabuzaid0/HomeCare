"use client";
// The little number on the cart icon in the header.
import { useCart } from "@/lib/cart";

export function CartCount() {
  const count = useCart().reduce((sum, l) => sum + l.quantity, 0);
  if (count === 0) return null;
  return (
    <span className="absolute -end-1 -top-1 inline-flex min-w-5 items-center justify-center rounded-full bg-accent-700 px-1 text-xs font-bold text-white">
      {count}
    </span>
  );
}
