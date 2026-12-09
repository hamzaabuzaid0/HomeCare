import { dictionaries, type Locale } from "@/i18n";

/** The four promises that build trust: shown under the home page hero and on product pages. */
export function TrustStrip({ locale }: { locale: Locale }) {
  // "@container" makes the columns follow the width of the space the strip sits in, not the whole screen.
  return (
    <div className="@container">
      <ul className="grid grid-cols-2 gap-3 @3xl:grid-cols-4">
        {dictionaries[locale].trust.map((item) => (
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
