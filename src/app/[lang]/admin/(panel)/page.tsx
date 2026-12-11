// /ar/admin → the orders list (part 2 adds a sales dashboard here).
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getLocale } from "@/i18n/server";

export default function AdminHome({ searchParams }: PageProps<"/[lang]/admin">) {
  return (
    <Suspense>
      <GoToOrders searchParams={searchParams} />
    </Suspense>
  );
}

async function GoToOrders({ searchParams }: { searchParams: PageProps<"/[lang]/admin">["searchParams"] }) {
  const [locale, sp] = await Promise.all([getLocale(), searchParams]);
  redirect(`/${locale}/admin/orders${sp.denied ? "?denied=1" : ""}`);
  return null;
}
