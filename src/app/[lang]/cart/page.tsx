// Cart page: /ar/cart
import type { Metadata } from "next";
import { getDictionary, getLocale } from "@/i18n/server";
import { getActiveProducts } from "@/lib/catalog";
import { CartView } from "@/components/cart-view";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getDictionary();
  return { title: t.cart.title, robots: { index: false } };
}

export default async function CartPage() {
  const [locale, t, products] = await Promise.all([getLocale(), getDictionary(), getActiveProducts()]);
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold">{t.cart.title}</h1>
      <CartView
        locale={locale}
        t={t.cart}
        // Only what the cart needs: never send more data to the browser than necessary
        products={products.map((p) => ({
          slug: p.slug,
          name: locale === "ar" ? p.nameAr : p.nameEn,
          price: p.price,
          stock: p.stock,
          imageUrl: p.imageUrl,
        }))}
      />
    </div>
  );
}
