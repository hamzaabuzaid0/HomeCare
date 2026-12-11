// /ar/admin → the owner lands on the sales dashboard, staff on the orders list.
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getLocale } from "@/i18n/server";
import { requireAdmin } from "@/lib/admin";
import { can } from "@/lib/permissions";

export default function AdminHome({ searchParams }: PageProps<"/[lang]/admin">) {
  return (
    <Suspense>
      <GoHome searchParams={searchParams} />
    </Suspense>
  );
}

async function GoHome({ searchParams }: { searchParams: PageProps<"/[lang]/admin">["searchParams"] }) {
  const [user, locale, sp] = await Promise.all([requireAdmin(), getLocale(), searchParams]);
  if (sp.denied) redirect(`/${locale}/admin/orders?denied=1`);
  redirect(`/${locale}/admin/${can(user.role, { report: ["view"] }) ? "dashboard" : "orders"}`);
  return null;
}
