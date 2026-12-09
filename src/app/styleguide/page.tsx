// Style guide: a page that shows every design token and component in Arabic (RTL) and English (LTR).
// It's for us, not customers: it's hidden from Google and will be removed or protected before launch.

import type { Metadata } from "next";
import type { ReactNode } from "react";
import catalog from "../../../products/catalog.json";
import { Logo } from "@/components/logo";
import { ProductCard } from "@/components/product-card";
import { TrustStrip } from "@/components/trust-strip";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, RadioCard, Select, TextInput } from "@/components/ui/field";
import type { Locale } from "@/lib/format";

export const metadata: Metadata = {
  title: "Style guide · HomeCare",
  robots: { index: false, follow: false },
};

const swatches = [
  ["primary-50", "bg-primary-50"],
  ["primary-100", "bg-primary-100"],
  ["primary-500", "bg-primary-500"],
  ["primary-700", "bg-primary-700"],
  ["primary-900", "bg-primary-900"],
  ["accent-100", "bg-accent-100"],
  ["accent-500", "bg-accent-500"],
  ["accent-700", "bg-accent-700"],
  ["canvas", "bg-canvas"],
  ["line", "bg-line"],
  ["muted", "bg-muted"],
  ["ink", "bg-ink"],
] as const;

const text = {
  ar: {
    heading: "أجهزة رعاية منزلية موثوقة",
    body: "منتجات مختارة بعناية للأم والطفل والعناية اليومية، مع الدفع عند الاستلام والتوصيل لكل محافظات مصر.",
    buy: "تسوّق الآن",
    more: "اعرف أكثر",
    whatsapp: "اسألنا على واتساب",
    inStock: "● متوفر",
    cod: "الدفع عند الاستلام",
    new: "جديد",
    low: "باقي 3 قطع",
    name: "الاسم بالكامل",
    phone: "رقم الموبايل",
    phoneHint: "هنتصل بيك على الرقم ده لتأكيد الطلب",
    phoneError: "اكتب رقم موبايل مصري صحيح (11 رقم يبدأ بـ 01)",
    gov: "المحافظة",
    choose: "اختر المحافظة",
    payCod: "الدفع عند الاستلام",
    payCodHint: "ادفع كاش للمندوب",
    payOnline: "بطاقة أو محفظة إلكترونية",
    payOnlineHint: "Visa · Mastercard · Meeza · Vodafone Cash",
  },
  en: {
    heading: "Home care devices you can trust",
    body: "Carefully chosen products for mother, baby and everyday care, with cash on delivery to every governorate in Egypt.",
    buy: "Shop now",
    more: "Learn more",
    whatsapp: "Ask us on WhatsApp",
    inStock: "● In stock",
    cod: "Cash on delivery",
    new: "New",
    low: "Only 3 left",
    name: "Full name",
    phone: "Mobile number",
    phoneHint: "We'll call this number to confirm your order",
    phoneError: "Enter a valid Egyptian mobile number (11 digits starting with 01)",
    gov: "Governorate",
    choose: "Choose governorate",
    payCod: "Cash on delivery",
    payCodHint: "Pay the courier in cash",
    payOnline: "Card or mobile wallet",
    payOnlineHint: "Visa · Mastercard · Meeza · Vodafone Cash",
  },
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">{title}</h2>
      {children}
    </section>
  );
}

function Column({ locale }: { locale: Locale }) {
  const t = text[locale];
  const products = catalog.products.slice(0, 4).map((p, i) => ({
    slug: p.slug,
    name: locale === "ar" ? p.name_ar : p.name_en,
    price: p.price * 100, // catalog.json is in pounds; components take piasters
    imageSrc: `/images/products/${p.slug}.jpg`,
    inStock: i !== 3,
    badge: i === 0 ? t.new : undefined,
  }));

  return (
    <div dir={locale === "ar" ? "rtl" : "ltr"} lang={locale} className="flex flex-col gap-8 rounded-card bg-canvas p-4 sm:p-6">
      <Section title={locale === "ar" ? "الشعار · Logo" : "Logo"}>
        <Logo locale={locale} />
      </Section>

      <Section title={locale === "ar" ? "الخطوط · Typography" : "Typography"}>
        <h1 className="text-3xl font-bold leading-tight">{t.heading}</h1>
        <h2 className="text-xl font-semibold">{t.cod}</h2>
        <p className="text-base">{t.body}</p>
        <p className="text-sm text-muted">{t.body}</p>
      </Section>

      <Section title={locale === "ar" ? "الأزرار · Buttons" : "Buttons"}>
        <div className="flex flex-wrap gap-3">
          <Button>{t.buy}</Button>
          <Button variant="secondary">{t.more}</Button>
          <Button variant="ghost">{t.whatsapp}</Button>
          <Button disabled>{t.buy}</Button>
        </div>
        <Button size="lg" fullWidth>
          {t.buy}
        </Button>
      </Section>

      <Section title={locale === "ar" ? "الشارات · Badges" : "Badges"}>
        <div className="flex flex-wrap gap-2">
          <Badge tone="success">{t.inStock}</Badge>
          <Badge tone="brand">💵 {t.cod}</Badge>
          <Badge tone="accent">{t.new}</Badge>
          <Badge tone="warning">{t.low}</Badge>
          <Badge>EGP / ج.م</Badge>
        </div>
      </Section>

      <Section title={locale === "ar" ? "شريط الثقة · Trust strip" : "Trust strip"}>
        <TrustStrip locale={locale} />
      </Section>

      <Section title={locale === "ar" ? "بطاقات المنتجات · Product cards" : "Product cards"}>
        <div className="grid grid-cols-2 gap-3">
          {products.map((p) => (
            <ProductCard key={p.slug} product={p} locale={locale} />
          ))}
        </div>
      </Section>

      <Section title={locale === "ar" ? "النماذج · Form" : "Form"}>
        <Field label={t.name} id={`name-${locale}`}>
          <TextInput id={`name-${locale}`} autoComplete="name" />
        </Field>
        <Field label={t.phone} id={`phone-${locale}`} hint={t.phoneHint}>
          <TextInput id={`phone-${locale}`} type="tel" inputMode="tel" dir="ltr" placeholder="01xxxxxxxxx" />
        </Field>
        <Field label={t.phone} id={`phone-bad-${locale}`} error={t.phoneError}>
          <TextInput id={`phone-bad-${locale}`} type="tel" dir="ltr" defaultValue="0123" invalid />
        </Field>
        <Field label={t.gov} id={`gov-${locale}`}>
          <Select id={`gov-${locale}`} defaultValue="">
            <option value="" disabled>
              {t.choose}
            </option>
            <option>{locale === "ar" ? "القاهرة" : "Cairo"}</option>
            <option>{locale === "ar" ? "الجيزة" : "Giza"}</option>
            <option>{locale === "ar" ? "الإسكندرية" : "Alexandria"}</option>
          </Select>
        </Field>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-sm font-semibold">{locale === "ar" ? "طريقة الدفع" : "Payment method"}</legend>
          <RadioCard name={`pay-${locale}`} defaultChecked title={`💵 ${t.payCod}`} description={t.payCodHint} />
          <RadioCard name={`pay-${locale}`} title={`💳 ${t.payOnline}`} description={t.payOnlineHint} />
        </fieldset>
      </Section>
    </div>
  );
}

export default function StyleGuidePage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8">
      <header dir="ltr" className="flex flex-col gap-3">
        <h1 className="text-2xl font-bold">HomeCare style guide</h1>
        <p className="text-muted">Every colour and component, in Arabic (right to left) and English (left to right).</p>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-12">
          {swatches.map(([name, bg]) => (
            <div key={name} className="flex flex-col gap-1">
              <div className={`h-12 rounded-control border border-line ${bg}`} />
              <span className="text-xs text-muted">{name}</span>
            </div>
          ))}
        </div>
      </header>
      <div className="grid gap-6 lg:grid-cols-2">
        <Column locale="ar" />
        <Column locale="en" />
      </div>
    </main>
  );
}
