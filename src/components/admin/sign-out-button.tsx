"use client";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export function SignOutButton({ locale, label }: { locale: string; label: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={async () => {
        await authClient.signOut();
        router.replace(`/${locale}/admin/login`);
        router.refresh();
      }}
      className="inline-flex min-h-11 items-center rounded-control px-3 text-sm font-semibold text-muted hover:bg-primary-50"
    >
      {label}
    </button>
  );
}
