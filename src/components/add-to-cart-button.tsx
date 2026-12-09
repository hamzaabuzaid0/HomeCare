"use client";
// Placeholder until the cart exists (Phase 6): the button works, but only shows a friendly note.

import { useState } from "react";
import { Button } from "@/components/ui/button";

type Props = {
  inStock: boolean;
  labels: { add: string; out: string; soon: string };
  size?: "md" | "lg";
};

export function AddToCartButton({ inStock, labels, size = "md" }: Props) {
  const [showNote, setShowNote] = useState(false);
  return (
    <div className="flex w-full flex-col gap-2">
      <Button fullWidth size={size} disabled={!inStock} onClick={() => setShowNote(true)}>
        {inStock ? labels.add : labels.out}
      </Button>
      {showNote && (
        <p role="status" className="rounded-control bg-warning-bg px-3 py-2 text-sm text-warning-ink">
          {labels.soon}
        </p>
      )}
    </div>
  );
}
