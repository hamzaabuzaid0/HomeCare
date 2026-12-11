"use client";
// Turning on 2FA: confirm password → scan QR code → type the first code → done.
// The secret inside the QR code is created by Better Auth on the server and stored there;
// your phone's app uses the same secret + the current time to make a new 6-digit code every 30 seconds.
import { useState, type FormEvent } from "react";
import QRCode from "qrcode";
import { authClient, goToDashboard } from "@/lib/auth-client";
import type { Dictionary, Locale } from "@/i18n";
import { Alert, buttonClass, inputClass } from "@/components/admin/ui";

type Labels = Dictionary["admin"]["setup2fa"];
type LoginLabels = Dictionary["admin"]["login"];

export function TwoFactorSetup({ locale, t, tl }: { locale: Locale; t: Labels; tl: LoginLabels }) {
  const [setup, setSetup] = useState<{ qr: string; secret: string; backupCodes: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function start(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const password = String(new FormData(e.currentTarget).get("password"));
    const { data, error } = await authClient.twoFactor.enable({ password, method: "totp" });
    if (error || !data || data.method !== "totp") {
      setBusy(false);
      return setError(error?.status === 429 ? tl.errors.tooMany : tl.errors.invalid);
    }
    const qr = await QRCode.toDataURL(data.totpURI, { margin: 1, width: 220 });
    const secret = new URL(data.totpURI).searchParams.get("secret") ?? "";
    setSetup({ qr, secret, backupCodes: data.backupCodes });
    setBusy(false);
  }

  async function finish(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const code = String(new FormData(e.currentTarget).get("code")).replace(/\s/g, "");
    const { error } = await authClient.twoFactor.verifyTotp({ code });
    setBusy(false);
    if (error) return setError(error.status === 429 ? tl.errors.tooMany : tl.errors.code);
    goToDashboard(`/${locale}/admin`);
  }

  if (!setup) {
    return (
      <form onSubmit={start} className="flex flex-col gap-4" noValidate>
        <h2 className="font-bold">{t.step1}</h2>
        <input name="password" type="password" required autoComplete="current-password" dir="ltr" className={inputClass} aria-label={tl.password} />
        {error && <Alert>{error}</Alert>}
        <button className={buttonClass} disabled={busy}>
          {t.next}
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={finish} className="flex flex-col gap-5" noValidate>
      <div className="flex flex-col gap-3">
        <h2 className="font-bold">{t.step2}</h2>
        {/* eslint-disable-next-line @next/next/no-img-element -- a generated data: URL, nothing to optimise */}
        <img src={setup.qr} alt="QR code" width={220} height={220} className="self-center rounded-control border border-line" />
        <p className="text-sm text-muted">{t.manual}</p>
        <code dir="ltr" className="break-all rounded-control bg-canvas p-2 text-center text-sm">
          {setup.secret}
        </code>
      </div>
      <div className="flex flex-col gap-2 rounded-control border border-warning-ink/20 bg-warning-bg p-3 text-warning-ink">
        <h2 className="font-bold">{t.backupTitle}</h2>
        <p className="text-sm">{t.backupHelp}</p>
        <ul dir="ltr" className="grid grid-cols-2 gap-1 font-mono text-sm">
          {setup.backupCodes.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </div>
      <label className="flex flex-col gap-1 font-bold">
        {t.step3}
        <input
          name="code"
          required
          autoComplete="one-time-code"
          inputMode="numeric"
          dir="ltr"
          className={`${inputClass} text-center text-xl tracking-[0.3em]`}
        />
      </label>
      {error && <Alert>{error}</Alert>}
      <button className={buttonClass} disabled={busy}>
        {t.finish}
      </button>
    </form>
  );
}
