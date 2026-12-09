import type { Locale } from "@/lib/format";

const items = {
  ar: [
    { icon: "💵", title: "الدفع عند الاستلام", text: "ادفع كاش لما الطلب يوصلك" },
    { icon: "🚚", title: "توصيل لكل مصر", text: "خلال 2–6 أيام عمل" },
    { icon: "↩️", title: "إرجاع خلال 14 يوم", text: "للمنتجات غير المفتوحة" },
    { icon: "💬", title: "اسألنا على واتساب", text: "نرد عليك بسرعة" },
  ],
  en: [
    { icon: "💵", title: "Cash on delivery", text: "Pay when your order arrives" },
    { icon: "🚚", title: "Delivery across Egypt", text: "In 2–6 working days" },
    { icon: "↩️", title: "14-day returns", text: "On unopened products" },
    { icon: "💬", title: "Ask us on WhatsApp", text: "We reply quickly" },
  ],
};

/** The four promises that build trust: shown under the home page hero and in the footer. */
export function TrustStrip({ locale }: { locale: Locale }) {
  // "@container" makes the columns follow the width of the space the strip sits in, not the whole screen.
  return (
    <div className="@container">
      <ul className="grid grid-cols-2 gap-3 @3xl:grid-cols-4">
        {items[locale].map((item) => (
          <li key={item.title} className="flex items-start gap-3 rounded-card bg-surface p-3 shadow-card">
            <span className="text-2xl" aria-hidden="true">
              {item.icon}
            </span>
            <span className="flex flex-col">
              <span className="text-sm font-semibold">{item.title}</span>
              <span className="text-xs text-muted">{item.text}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
