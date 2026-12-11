"use client";
import { useRef, useState, useTransition, type FormEvent } from "react";
import type { Dictionary } from "@/i18n";
import { createStaff, setStaffAccess, setStaffPassword } from "@/app/[lang]/admin/(panel)/staff/actions";
import { Alert, buttonClass, inputClass, secondaryButtonClass } from "@/components/admin/ui";

type Labels = Dictionary["admin"]["staff"];

export function AddStaffForm({ t }: { t: Labels }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setMessage(null);
    startTransition(async () => {
      const r = await createStaff({ name: String(f.get("name")), email: String(f.get("email")), password: String(f.get("password")) });
      if (r.ok) formRef.current?.reset();
      setMessage(r.ok ? { ok: true, text: t.created } : { ok: false, text: t.errors[r.error] });
    });
  }

  return (
    <form ref={formRef} onSubmit={submit} className="grid gap-3 sm:grid-cols-2" noValidate>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        {t.name}
        <input name="name" required maxLength={60} className={inputClass} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        {t.email}
        <input name="email" type="email" required dir="ltr" autoComplete="off" className={inputClass} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold sm:col-span-2">
        {t.password}
        <input name="password" type="password" required minLength={10} dir="ltr" autoComplete="new-password" className={inputClass} />
      </label>
      <div className="flex flex-col gap-2 sm:col-span-2">
        {message && <Alert tone={message.ok ? "success" : "danger"}>{message.text}</Alert>}
        <button className={`${buttonClass} self-start`} disabled={pending}>
          {t.add}
        </button>
      </div>
    </form>
  );
}

export function AccessButton({ userId, banned, t }: { userId: string; banned: boolean; t: Labels }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      className={`${banned ? secondaryButtonClass : secondaryButtonClass.replace("text-ink", "text-danger")} min-h-9 text-sm`}
      disabled={pending}
      onClick={() => startTransition(async () => void (await setStaffAccess(userId, banned)))}
    >
      {banned ? t.restore : t.remove}
    </button>
  );
}

export function ResetPasswordForm({ userId, t }: { userId: string; t: Labels }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  if (!open) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <button className={`${secondaryButtonClass} min-h-9 text-sm`} onClick={() => { setOpen(true); setMessage(null); }}>
          {t.resetPassword}
        </button>
        {message?.ok && <span role="status" className="text-sm font-semibold text-success">{message.text}</span>}
      </div>
    );
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const password = String(new FormData(e.currentTarget).get("password") ?? "");
    startTransition(async () => {
      const r = await setStaffPassword(userId, password);
      setMessage(r.ok ? { ok: true, text: t.passwordSet } : { ok: false, text: t.errors[r.error] });
      if (r.ok) setOpen(false);
    });
  }
  return (
    <form onSubmit={submit} className="flex w-full flex-wrap items-end gap-2">
      <label className="flex min-w-56 flex-1 flex-col gap-1 text-sm font-semibold">
        {t.newPassword}
        <input name="password" type="password" required minLength={10} maxLength={128} dir="ltr" autoComplete="new-password" className={inputClass} />
      </label>
      <button className={buttonClass} disabled={pending}>{t.resetPassword}</button>
      {message && <div className="w-full"><Alert tone={message.ok ? "success" : "danger"}>{message.text}</Alert></div>}
    </form>
  );
}
