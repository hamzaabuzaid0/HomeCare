"use client";
import { useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import type { Dictionary, Locale } from "@/i18n";
import { createFirstOwner } from "@/app/[lang]/admin/first-owner/actions";
import { Alert, buttonClass, inputClass } from "@/components/admin/ui";

export function FirstOwnerForm({ locale, t }: { locale: Locale; t: Dictionary["admin"]["firstOwner"] }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (f.get("password") !== f.get("again")) return setError(t.mismatch);
    setError(null);
    startTransition(async () => {
      const r = await createFirstOwner({ name: String(f.get("name")), email: String(f.get("email")), password: String(f.get("password")) });
      if (r.ok) setDone(true);
      else setError(r.error === "closed" ? t.closed : t.invalid);
    });
  }

  if (done) {
    return (
      <div className="flex flex-col gap-4">
        <Alert tone="success">{t.created}</Alert>
        <Link href={`/${locale}/admin/login`} className={buttonClass}>
          {t.signIn}
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        {t.name}
        <input name="name" required maxLength={60} autoComplete="name" className={inputClass} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        {t.email}
        <input name="email" type="email" required dir="ltr" autoComplete="username" className={inputClass} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        {t.password}
        <input name="password" type="password" required minLength={10} dir="ltr" autoComplete="new-password" className={inputClass} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        {t.again}
        <input name="again" type="password" required minLength={10} dir="ltr" autoComplete="new-password" className={inputClass} />
      </label>
      {error && <Alert>{error}</Alert>}
      <button className={buttonClass} disabled={pending}>
        {t.create}
      </button>
    </form>
  );
}
