"use client";
import { useRef, useState, useTransition, type FormEvent } from "react";
import type { Dictionary } from "@/i18n";
import { createDiscount, setDiscountActive } from "@/app/[lang]/admin/(panel)/discounts/actions";
import { Alert, buttonClass, inputClass, secondaryButtonClass } from "@/components/admin/ui";

type Labels = Dictionary["admin"]["discounts"];

export function AddDiscountForm({ t }: { t: Labels }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [type, setType] = useState<"PERCENT" | "FIXED">("PERCENT");
  const formRef = useRef<HTMLFormElement>(null);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? "");
    setMessage(null);
    startTransition(async () => {
      const r = await createDiscount({
        code: v("code"),
        type,
        value: v("value"),
        minSubtotal: v("minSubtotal"),
        startsAt: v("startsAt"),
        endsAt: v("endsAt"),
        maxUses: v("maxUses"),
      });
      if (r.ok) formRef.current?.reset();
      setMessage(r.ok ? { ok: true, text: t.created } : { ok: false, text: t.errors[r.error] });
    });
  }

  const label = "flex flex-col gap-1 text-sm font-semibold";
  return (
    <form ref={formRef} onSubmit={submit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" noValidate>
      <label className={label}>
        {t.code}
        <input name="code" required maxLength={30} dir="ltr" autoComplete="off" placeholder="RAMADAN10" className={`${inputClass} uppercase`} />
        <span className="text-xs font-normal text-muted">{t.codeHint}</span>
      </label>
      <fieldset className={label}>
        <legend className="mb-1">{t.type}</legend>
        <div className="flex gap-2">
          {(["PERCENT", "FIXED"] as const).map((k) => (
            <label key={k} className={`flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-control border px-3 ${type === k ? "border-primary-700 bg-primary-50 text-primary-800" : "border-line"}`}>
              <input type="radio" name="type" value={k} checked={type === k} onChange={() => setType(k)} className="sr-only" />
              {k === "PERCENT" ? t.percent : t.fixed}
            </label>
          ))}
        </div>
      </fieldset>
      <label className={label}>
        {t.value} ({type === "PERCENT" ? "%" : "EGP"})
        <input name="value" type="number" required min={1} max={type === "PERCENT" ? 90 : 100000} step={type === "PERCENT" ? 1 : 0.01} dir="ltr" className={inputClass} />
      </label>
      <label className={label}>
        {t.minSubtotal}
        <input name="minSubtotal" type="number" min={0} step={0.01} dir="ltr" className={inputClass} />
      </label>
      <label className={label}>
        {t.startsAt}
        <input name="startsAt" type="date" dir="ltr" className={inputClass} />
      </label>
      <label className={label}>
        {t.endsAt}
        <input name="endsAt" type="date" dir="ltr" className={inputClass} />
      </label>
      <label className={label}>
        {t.maxUses}
        <input name="maxUses" type="number" min={1} step={1} dir="ltr" className={inputClass} />
      </label>
      <div className="flex flex-col gap-2 sm:col-span-2 lg:col-span-3">
        {message && <Alert tone={message.ok ? "success" : "danger"}>{message.text}</Alert>}
        <button className={`${buttonClass} self-start`} disabled={pending}>
          {t.create}
        </button>
      </div>
    </form>
  );
}

export function DiscountToggle({ id, active, t }: { id: string; active: boolean; t: Labels }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      className={`${active ? secondaryButtonClass.replace("text-ink", "text-danger") : secondaryButtonClass} min-h-9 text-sm`}
      disabled={pending}
      onClick={() => startTransition(async () => void (await setDiscountActive(id, !active)))}
    >
      {active ? t.turnOff : t.turnOn}
    </button>
  );
}
