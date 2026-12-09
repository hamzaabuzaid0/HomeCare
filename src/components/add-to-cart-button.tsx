"use client";
// Adds a product to the cart (in this browser). After adding, shows a link to the cart.

import Link from "next/link";
import { useState } from "react";
import { cart, MAX_PER_ITEM, useCart } from "@/lib/cart";
import { Button } from "@/components/ui/button";

type Props = {
  slug: string;
  stock: number;
  cartHref: string;
  labels: { add: string; out: string; added: string; view: string; max: string };
  size?: "md" | "lg";
};

export function AddToCartButton({ slug, stock, cartHref, labels, size = "md" }: Props) {
  const lines = useCart();
  const [justAdded, setJustAdded] = useState(false);
  const inCart = lines.find((l) => l.slug === slug)?.quantity ?? 0;
  const limit = Math.min(stock, MAX_PER_ITEM);
  const atLimit = stock > 0 && inCart >= limit;

  return (
    <div className="flex w-full flex-col gap-2">
      <Button
        fullWidth
        size={size}
        disabled={stock <= 0 || atLimit}
        onClick={() => {
          cart.add(slug, 1, stock);
          setJustAdded(true);
        }}
      >
        {stock <= 0 ? labels.out : labels.add}
      </Button>
      {(justAdded || atLimit) && (
        <p role="status" className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className={atLimit ? "text-warning-ink" : "text-success"}>{atLimit ? labels.max : labels.added}</span>
          <Link href={cartHref} className="font-semibold text-primary-700 underline">
            {labels.view}
          </Link>
        </p>
      )}
    </div>
  );
}
