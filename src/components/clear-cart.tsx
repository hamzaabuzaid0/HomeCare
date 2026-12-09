"use client";
// Empties the cart once, when the order confirmation page is shown.
import { useEffect } from "react";
import { cart } from "@/lib/cart";

export function ClearCart() {
  useEffect(() => cart.clear(), []);
  return null;
}
