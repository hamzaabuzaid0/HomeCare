"use client";
// One editable product row (owner only). Staff see a read-only version.
import { useState, useTransition } from "react";
import Image from "next/image";
import type { Dictionary } from "@/i18n";
import { updateProduct } from "@/app/[lang]/admin/(panel)/products/actions";
import { buttonClass, inputClass } from "@/components/admin/ui";

export type AdminProduct = { id: string; name: string; image: string | null; price: number; stock: number; isActive: boolean };
type Labels = Dictionary["admin"]["products"];

export function ProductRow({ product, t, canEdit, priceText }: { product: AdminProduct; t: Labels; canEdit: boolean; priceText: string }) {
  const [price, setPrice] = useState(String(product.price / 100));
  const [stock, setStock] = useState(String(product.stock));
  const [active, setActive] = useState(product.isActive);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  // When the server sends fresh numbers (after a save or a conflict), show them.
  const [seen, setSeen] = useState(product);
  if (seen !== product) {
    setSeen(product);
    setPrice(String(product.price / 100));
    setStock(String(product.stock));
    setActive(product.isActive);
  }

  function save() {
    setMessage(null);
    startTransition(async () => {
      const r = await updateProduct({
        id: product.id,
        expected: { price: product.price, stock: product.stock, isActive: product.isActive },
        priceEgp: Number(price),
        stock: Number(stock),
        isActive: active,
      });
      setMessage(r.ok ? { ok: true, text: t.saved } : { ok: false, text: r.error === "conflict" ? t.conflict : t.invalid });
    });
  }

  const low = product.stock <= 3;
  return (
    <li className="flex flex-col gap-3 py-3 sm:flex-row sm:flex-wrap sm:items-center">
      <div className="flex flex-1 items-center gap-3">
        <div className="relative size-14 shrink-0 overflow-hidden rounded-control border border-line bg-white">
          {product.image && <Image src={product.image} alt="" fill sizes="56px" className="object-contain p-1" />}
        </div>
        <div>
          <p className="font-semibold">{product.name}</p>
          {!canEdit && (
            <p className="text-sm text-muted">
              {priceText} · {t.stock}: <span className={low ? "font-bold text-danger" : ""}>{product.stock}</span>
              {low && ` (${t.low})`} · {product.isActive ? t.visible : t.hidden}
            </p>
          )}
        </div>
      </div>
      {canEdit && (
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex w-28 flex-col gap-1 text-xs font-semibold text-muted">
            {t.price}
            <input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" dir="ltr" className={inputClass} />
          </label>
          <label className="flex w-24 flex-col gap-1 text-xs font-semibold text-muted">
            <span>
              {t.stock} {low && <span className="text-danger">({t.low})</span>}
            </span>
            <input value={stock} onChange={(e) => setStock(e.target.value)} inputMode="numeric" dir="ltr" className={inputClass} />
          </label>
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="size-5" />
            {t.visible}
          </label>
          <button className={buttonClass} disabled={pending} onClick={save}>
            {t.save}
          </button>
        </div>
      )}
      {message && (
        <p role="status" className={`text-sm sm:basis-full ${message.ok ? "text-success" : "text-danger"}`}>
          {message.text}
        </p>
      )}
    </li>
  );
}
