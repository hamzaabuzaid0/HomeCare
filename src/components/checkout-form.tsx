"use client";
// The checkout form. It shows prices for the customer's convenience, but the SERVER recalculates
// everything when the order is placed (see src/app/[lang]/checkout/actions.ts).

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { placeOrder, previewDiscount, type CheckoutResult, type FieldName } from "@/app/[lang]/(store)/checkout/actions";
import type { DiscountProblem } from "@/lib/discount-rules";
import { formatPrice, type Locale } from "@/lib/format";
import { fill, type Dictionary } from "@/i18n";
import { useCartLines, type CartProduct } from "@/components/cart-view";
import { Button } from "@/components/ui/button";
import { Field, RadioCard, Select, TextInput } from "@/components/ui/field";

type Governorate = { code: string; name: string; fee: number };

type Props = {
  locale: Locale;
  products: CartProduct[];
  governorates: Governorate[];
  onlineEnabled: boolean;
  t: Dictionary["checkout"];
  tCart: Dictionary["cart"];
};

export function CheckoutForm({ locale, products, governorates, onlineEnabled, t, tCart }: Props) {
  const router = useRouter();
  const { rows, subtotal, problems, count } = useCartLines(products);
  const [governorate, setGovernorate] = useState("");
  const [method, setMethod] = useState<"COD" | "ONLINE">("COD");
  const [result, setResult] = useState<Extract<CheckoutResult, { ok: false }> | null>(null);
  const [pending, startTransition] = useTransition();
  const [codeInput, setCodeInput] = useState("");
  const [applied, setApplied] = useState<{ code: string; amount: number } | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [checkingCode, startCodeCheck] = useTransition();

  // The cart can change after a code was applied: the amount is only a preview anyway
  // (the server recalculates it when the order is placed), but drop it if the cart changed.
  const cartKey = rows.map((r) => `${r.slug}:${r.quantity}`).join(",");
  const [appliedFor, setAppliedFor] = useState(cartKey);
  if (applied && appliedFor !== cartKey) {
    setApplied(null);
    setAppliedFor(cartKey);
  }

  const codeMessage = (problem: DiscountProblem, min?: number) =>
    fill(t.discountErrors[problem], { min: formatPrice(min ?? 0, locale) });

  function applyCode() {
    if (!codeInput.trim()) return;
    startCodeCheck(async () => {
      const res = await previewDiscount({ code: codeInput, items: rows.map((r) => ({ slug: r.slug, quantity: r.quantity })) }).catch(() => null);
      if (!res) {
        setCodeError(t.errors.generic);
      } else if (res.ok) {
        setApplied({ code: res.code, amount: res.amount });
        setAppliedFor(cartKey);
        setCodeError(null);
      } else {
        setApplied(null);
        setCodeError(codeMessage(res.problem, res.min));
      }
    });
  }

  const fee = governorates.find((g) => g.code === governorate)?.fee;
  const bad = (f: FieldName) => result?.fields?.includes(f) ?? false;

  if (count === 0) {
    return (
      <div className="flex flex-col items-center gap-4 py-12 text-center">
        <p className="text-lg">{tCart.empty}</p>
        <Link href={`/${locale}`} className="font-semibold text-primary-700 underline">{tCart.continue}</Link>
      </div>
    );
  }

  // onSubmit (not <form action>): React resets the form after an "action", which would erase what
  // the customer typed whenever we show an error. With onSubmit their input stays.
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (k: string) => String(form.get(k) ?? "");
    startTransition(async () => {
      const res = await placeOrder({
        locale,
        items: rows.map((r) => ({ slug: r.slug, quantity: r.quantity })),
        name: value("name"),
        phone: value("phone"),
        email: value("email"),
        governorateCode: value("governorate"),
        area: value("area"),
        addressLine: value("addressLine"),
        notes: value("notes"),
        paymentMethod: method,
        discountCode: applied?.code,
      });
      if (res.ok) {
        // The cart is emptied on the confirmation page (and for card payments, only if the payment worked)
        if (res.redirectTo.startsWith("http")) window.location.href = res.redirectTo; // Paymob's page
        else router.push(res.redirectTo);
      } else if (res.error === "discount") {
        setApplied(null);
        setCodeError(codeMessage(res.details?.problem ?? "notFound", res.details?.min));
      } else {
        setResult(res);
        if (res.error === "stock" || res.error === "unavailable") router.refresh(); // fetch the new stock numbers
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });
  }

  const generalError =
    result?.error === "stock" && !result.details?.count
      ? fill(t.errors.soldOut, { name: result.details?.name ?? "" })
      : result?.error === "stock"
      ? fill(t.errors.stock, { name: result.details?.name ?? "", count: result.details?.count ?? 0 })
      : result?.error && result.error !== "discount"
        ? t.errors[result.error]
        : null;

  return (
    <form onSubmit={submit} noValidate className="grid gap-6 lg:grid-cols-[1fr_22rem]">
      <div className="flex flex-col gap-6">
        {problems && !generalError && (
          <div role="alert" className="rounded-card border-2 border-danger bg-surface p-4 text-danger">
            {t.errors.cartProblem}{" "}
            <Link href={`/${locale}/cart`} className="font-semibold underline">{tCart.title}</Link>
          </div>
        )}
        {generalError && (
          <div role="alert" className="rounded-card border-2 border-danger bg-surface p-4 text-danger">
            {generalError}{" "}
            {(result?.error === "stock" || result?.error === "unavailable") && (
              <Link href={`/${locale}/cart`} className="font-semibold underline">{tCart.title}</Link>
            )}
          </div>
        )}

        <fieldset className="flex flex-col gap-4 rounded-card bg-surface p-4 shadow-card">
          <legend className="sr-only">{t.contact}</legend>
          <h2 className="text-lg font-bold">{t.contact}</h2>
          <Field label={t.name} id="name" error={bad("name") ? t.errors.name : undefined}>
            <TextInput id="name" name="name" autoComplete="name" required invalid={bad("name")} />
          </Field>
          <Field label={t.phone} id="phone" hint={t.phoneHint} error={bad("phone") ? t.errors.phone : undefined}>
            <TextInput id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" dir="ltr" required invalid={bad("phone")} />
          </Field>
          <Field label={t.email} id="email" error={bad("email") ? t.errors.email : undefined}>
            <TextInput id="email" name="email" type="email" autoComplete="email" dir="ltr" invalid={bad("email")} />
          </Field>
        </fieldset>

        <fieldset className="flex flex-col gap-4 rounded-card bg-surface p-4 shadow-card">
          <legend className="sr-only">{t.address}</legend>
          <h2 className="text-lg font-bold">{t.address}</h2>
          <Field label={t.governorate} id="governorate" error={bad("governorate") ? t.errors.governorate : undefined}>
            <Select
              id="governorate"
              name="governorate"
              required
              value={governorate}
              onChange={(e) => setGovernorate(e.target.value)}
              aria-invalid={bad("governorate") || undefined}
            >
              <option value="">{t.chooseGovernorate}</option>
              {governorates.map((g) => (
                <option key={g.code} value={g.code}>
                  {g.name} ({formatPrice(g.fee, locale)})
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t.area} id="area" error={bad("area") ? t.errors.area : undefined}>
            <TextInput id="area" name="area" autoComplete="address-level2" required invalid={bad("area")} />
          </Field>
          <Field label={t.addressLine} id="addressLine" error={bad("addressLine") ? t.errors.addressLine : undefined}>
            <TextInput id="addressLine" name="addressLine" autoComplete="street-address" required invalid={bad("addressLine")} />
          </Field>
          <Field label={t.notes} id="notes">
            <TextInput id="notes" name="notes" maxLength={300} />
          </Field>
        </fieldset>

        <fieldset className="flex flex-col gap-3 rounded-card bg-surface p-4 shadow-card">
          <legend className="text-lg font-bold">{t.payment}</legend>
          <RadioCard name="payment" value="COD" title={t.cod} description={t.codText} checked={method === "COD"} onChange={() => setMethod("COD")} />
          {onlineEnabled && (
            <RadioCard name="payment" value="ONLINE" title={t.card} description={t.cardText} checked={method === "ONLINE"} onChange={() => setMethod("ONLINE")} />
          )}
        </fieldset>
      </div>

      <aside className="flex h-fit flex-col gap-3 rounded-card bg-surface p-4 shadow-card lg:sticky lg:top-40">
        <h2 className="text-lg font-bold">{t.summary}</h2>
        <ul className="flex flex-col gap-2 border-b border-line pb-3 text-sm">
          {rows.map((r) => (
            <li key={r.slug} className="flex justify-between gap-2">
              <span>{r.product?.name ?? r.slug} × {r.quantity}</span>
              <span className="shrink-0">{r.product ? formatPrice(r.product.price * r.quantity, locale) : "—"}</span>
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-1.5 border-b border-line pb-3">
          <label htmlFor="discountCode" className="text-sm font-semibold">{t.discountCode}</label>
          {applied ? (
            <div className="flex items-center justify-between gap-2 rounded-control bg-success/10 px-3 py-2 text-sm text-success">
              <span dir="ltr" className="font-bold">{applied.code}</span>
              <button type="button" className="font-semibold underline" onClick={() => { setApplied(null); setCodeInput(""); }}>
                {t.removeCode}
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <TextInput
                id="discountCode"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); applyCode(); } }}
                dir="ltr"
                autoComplete="off"
                maxLength={30}
                invalid={!!codeError}
                aria-describedby={codeError ? "discountCode-error" : undefined}
              />
              <Button type="button" variant="secondary" onClick={applyCode} disabled={checkingCode || !codeInput.trim()}>
                {t.apply}
              </Button>
            </div>
          )}
          {codeError && <p id="discountCode-error" role="alert" className="text-sm text-danger">{codeError}</p>}
        </div>
        <dl className="flex flex-col gap-1.5 text-sm">
          <div className="flex justify-between"><dt>{t.subtotal}</dt><dd>{formatPrice(subtotal, locale)}</dd></div>
          {applied && (
            <div className="flex justify-between text-success"><dt>{fill(t.discountLine, { code: applied.code })}</dt><dd>−{formatPrice(applied.amount, locale)}</dd></div>
          )}
          <div className="flex justify-between"><dt>{t.delivery}</dt><dd>{fee === undefined ? <span className="text-muted">{t.deliveryChoose}</span> : formatPrice(fee, locale)}</dd></div>
          <div className="flex justify-between border-t border-line pt-2 text-lg font-bold"><dt>{t.total}</dt><dd>{formatPrice(subtotal - (applied?.amount ?? 0) + (fee ?? 0), locale)}</dd></div>
        </dl>
        <p className="text-xs text-muted">{t.vatNote}</p>
        <Button type="submit" size="lg" fullWidth disabled={pending || problems}>
          {pending ? t.placing : method === "ONLINE" ? t.payNow : t.placeOrder}
        </Button>
        <p className="rounded-control bg-warning-bg px-3 py-2 text-xs text-warning-ink">{t.demoNote}</p>
      </aside>
    </form>
  );
}
