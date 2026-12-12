"use client";
// Admin sign-in, in two steps: 1) email + password, 2) the 6-digit code from the authenticator app.
// The browser only SENDS what was typed; Better Auth checks everything on the server.
import { useState, type FormEvent } from "react";
import { authClient, goToDashboard } from "@/lib/auth-client";
import type { Dictionary, Locale } from "@/i18n";
import { Alert, buttonClass, inputClass } from "@/components/admin/ui";

type Labels = Dictionary["admin"]["login"];
type ErrorLike = { status?: number; code?: string } | null | undefined;

// After the password there are 10 minutes (and 5 tries) to enter the code. Then Better Auth answers with
// one of these, which is NOT the same as "wrong code".
const EXPIRED = ["INVALID_TWO_FACTOR_COOKIE", "TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE"];

function messageFor(error: ErrorLike, t: Labels, fallback: string) {
  if (!error) return null;
  if (error.status === 429) return t.errors.tooMany;
  if (error.code === "BANNED_USER" || error.status === 403) return t.errors.banned;
  if (error.status === 401 || error.status === 400) return fallback;
  return t.errors.generic;
}

export function LoginForm({ locale, t }: { locale: Locale; t: Labels }) {
  const [step, setStep] = useState<"password" | "code">("password");
  const [useBackup, setUseBackup] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const home = `/${locale}/admin`;

  async function signIn(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    const { data, error } = await authClient.signIn.email({
      email: String(form.get("email")),
      password: String(form.get("password")),
    });
    setBusy(false);
    if (error) return setError(messageFor(error, t, t.errors.invalid));
    // 2FA is on: the password was right, but no session yet until the code is verified
    if (data && "twoFactorRedirect" in data && data.twoFactorRedirect) return setStep("code");
    goToDashboard(home);
  }

  async function verify(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = String(new FormData(e.currentTarget).get("code")).replace(/\s/g, "");
    setBusy(true);
    setError(null);
    const { error } = useBackup
      ? await authClient.twoFactor.verifyBackupCode({ code })
      : await authClient.twoFactor.verifyTotp({ code });
    setBusy(false);
    if (error && EXPIRED.includes(error.code ?? "")) {
      // The code may have been right: the sign-in itself ran out. Start again from the password.
      setStep("password");
      setUseBackup(false);
      return setError(t.errors.expired);
    }
    if (error) return setError(messageFor(error, t, t.errors.code));
    goToDashboard(home);
  }

  if (step === "code") {
    return (
      <form onSubmit={verify} className="flex flex-col gap-4" noValidate>
        <h2 className="text-lg font-bold">{t.codeTitle}</h2>
        <p className="text-sm text-muted">{t.codeHelp}</p>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          {useBackup ? t.backupCode : t.code}
          <input
            name="code"
            required
            autoFocus
            autoComplete="one-time-code"
            inputMode={useBackup ? "text" : "numeric"}
            dir="ltr"
            className={`${inputClass} text-center text-xl tracking-[0.3em]`}
          />
        </label>
        {error && <Alert>{error}</Alert>}
        <button className={buttonClass} disabled={busy}>
          {t.verify}
        </button>
        <button type="button" className="text-sm text-primary-700 underline" onClick={() => setUseBackup(!useBackup)}>
          {useBackup ? t.useApp : t.useBackup}
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={signIn} className="flex flex-col gap-4" noValidate>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        {t.email}
        <input name="email" type="email" required autoComplete="username" dir="ltr" className={inputClass} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        {t.password}
        <input name="password" type="password" required autoComplete="current-password" dir="ltr" className={inputClass} />
      </label>
      {error && <Alert>{error}</Alert>}
      <button className={buttonClass} disabled={busy}>
        {t.submit}
      </button>
    </form>
  );
}
