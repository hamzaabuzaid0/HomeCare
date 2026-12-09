// Checkout page: /ar/checkout
import type { Metadata } from "next";
import { getDictionary, getLocale } from "@/i18n/server";
import { getActiveProducts, getGovernorates } from "@/lib/catalog";
import { paymobConfigured } from "@/lib/paymob";
import { CheckoutForm } from "@/components/checkout-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getDictionary();
  return { title: t.checkout.title, robots: { index: false } };
}

export default async function CheckoutPage() {
  const [locale, t, products, governorates] = await Promise.all([getLocale(), getDictionary(), getActiveProducts(), getGovernorates()]);
  const ar = locale === "ar";

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold">{t.checkout.title}</h1>
      <CheckoutForm
        locale={locale}
        t={t.checkout}
        tCart={t.cart}
        onlineEnabled={paymobConfigured()}
        products={products.map((p) => ({ slug: p.slug, name: ar ? p.nameAr : p.nameEn, price: p.price, stock: p.stock, imageUrl: p.imageUrl }))}
        governorates={governorates.map((g) => ({ code: g.code, name: ar ? g.nameAr : g.nameEn, fee: g.deliveryFee }))}
      />
    </div>
  );
}
