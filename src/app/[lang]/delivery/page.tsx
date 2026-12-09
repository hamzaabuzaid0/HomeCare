// Delivery areas & fees: /ar/delivery — the fees come from the Governorate table in the database.
import type { Metadata } from "next";
import { fill } from "@/i18n";
import { getDictionary, getLocale } from "@/i18n/server";
import { getGovernorates } from "@/lib/catalog";
import { formatPrice } from "@/lib/format";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getDictionary();
  return { title: t.delivery.title, description: t.delivery.intro };
}

export default async function DeliveryPage() {
  const [locale, t, governorates] = await Promise.all([getLocale(), getDictionary(), getGovernorates()]);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <h1 className="text-2xl font-bold">{t.delivery.title}</h1>
      <p className="text-muted">{t.delivery.intro}</p>
      <p className="rounded-card bg-primary-50 p-4 text-primary-900">💵 {t.delivery.codNote}</p>

      <div className="overflow-x-auto rounded-card border border-line bg-surface">
        <table className="w-full text-sm">
          <thead className="bg-canvas text-start">
            <tr>
              <th scope="col" className="px-4 py-3 text-start font-semibold">{t.delivery.governorate}</th>
              <th scope="col" className="px-4 py-3 text-start font-semibold">{t.delivery.fee}</th>
              <th scope="col" className="px-4 py-3 text-start font-semibold">{t.delivery.time}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {governorates.map((g) => (
              <tr key={g.code}>
                <th scope="row" className="px-4 py-2.5 text-start font-medium">{locale === "ar" ? g.nameAr : g.nameEn}</th>
                <td className="px-4 py-2.5">{formatPrice(g.deliveryFee, locale)}</td>
                <td className="px-4 py-2.5 text-muted">{fill(t.delivery.days, { min: g.deliveryDaysMin, max: g.deliveryDaysMax })}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
