import type { Metadata } from "next";
import { getDictionary, getLocale } from "@/i18n/server";
import { LoginForm } from "@/components/admin/login-form";
import { Logo } from "@/components/logo";

export const metadata: Metadata = { title: "Sign in" };

export default async function AdminLoginPage() {
  const [locale, t] = await Promise.all([getLocale(), getDictionary()]);
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-4 py-12">
      <div className="flex flex-col items-center gap-2 text-center">
        <Logo locale={locale} />
        <h1 className="text-xl font-bold">{t.admin.login.title}</h1>
      </div>
      <div className="rounded-card border border-line bg-surface p-6">
        <LoginForm locale={locale} t={t.admin.login} />
      </div>
    </main>
  );
}
