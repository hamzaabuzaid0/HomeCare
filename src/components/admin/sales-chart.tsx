// Daily sales as thin columns. Plain HTML/CSS drawn on the server: no chart library, no JavaScript.
// One series, so no legend: the title says what's plotted. Hover (or keyboard focus) on a day shows
// its numbers; "Show as a table" gives the same data as text for screen readers.
import { fill } from "@/i18n";
import type { Dictionary } from "@/i18n";
import { formatPrice, type Locale } from "@/lib/format";

type Day = { day: string; revenue: number; orders: number };

/** Round the top of the scale up to a "nice" number (1, 2, 5 × 10ⁿ) so gridlines read easily. */
function niceMax(v: number) {
  if (v <= 0) return 100_00;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 5, 10].map((m) => m * p).find((n) => n >= v)!;
}

export function SalesChart({ days, locale, t }: { days: Day[]; locale: Locale; t: Dictionary["admin"]["dashboard"] }) {
  const max = niceMax(Math.max(...days.map((d) => d.revenue)));
  const label = (ymd: string, opts: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", { ...opts, timeZone: "UTC" }).format(new Date(`${ymd}T12:00:00Z`));
  const short = (ymd: string) => label(ymd, { day: "numeric", month: "short" });
  const egp = (piasters: number) => formatPrice(piasters, locale);
  const ticks = [max, max / 2, 0];

  return (
    <figure className="flex flex-col gap-3">
      <figcaption className="font-bold">{t.chartTitle}</figcaption>
      {/* Time runs left → right in both languages, like a calendar strip */}
      <div dir="ltr" className="flex gap-2">
        <div aria-hidden className="flex h-44 flex-col justify-between text-end text-xs text-muted tabular-nums">
          {ticks.map((v) => <span key={v} className="-translate-y-1/2 first:translate-y-0 last:translate-y-0">{(v / 100).toLocaleString("en-US")}</span>)}
        </div>
        <div className="relative flex-1">
          {/* recessive hairline gridlines */}
          <div aria-hidden className="absolute inset-0 flex h-44 flex-col justify-between">
            {ticks.map((v) => <div key={v} className="border-t border-line" />)}
          </div>
          <ol className="relative flex h-44 items-end gap-0.5" aria-hidden>
            {days.map((d, i) => (
              <li key={d.day} tabIndex={0} className="group relative flex h-full flex-1 items-end justify-center outline-none">
                <span
                  className="w-full max-w-6 rounded-t-[4px] bg-primary-700 group-hover:bg-primary-800 group-focus:bg-primary-800"
                  style={{ height: d.revenue ? `max(2px, ${(d.revenue / max) * 100}%)` : 0 }}
                />
                <span className={`pointer-events-none absolute bottom-full z-10 mb-1 hidden whitespace-nowrap ${i < days.length / 3 ? "left-0" : i > (days.length * 2) / 3 ? "right-0" : "left-1/2 -translate-x-1/2"} rounded-control bg-ink px-2 py-1 text-xs text-white shadow-card group-hover:block group-focus:block`}>
                  <b>{label(d.day, { weekday: "short", day: "numeric", month: "short" })}</b> · {egp(d.revenue)} · {fill(t.orders, { count: d.orders })}
                </span>
              </li>
            ))}
          </ol>
          <div aria-hidden className="mt-1 flex justify-between text-xs text-muted">
            <span>{short(days[0].day)}</span>
            <span>{short(days[Math.floor(days.length / 2)].day)}</span>
            <span>{short(days[days.length - 1].day)}</span>
          </div>
        </div>
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer font-semibold text-primary-700">{t.chartTable}</summary>
        <table className="mt-2 w-full max-w-md text-start">
          <thead className="text-muted">
            <tr><th className="py-1 text-start font-semibold">{t.day}</th><th className="text-start font-semibold">{t.sales}</th><th className="text-start font-semibold">{t.ordersCol}</th></tr>
          </thead>
          <tbody>
            {days.map((d) => (
              <tr key={d.day} className="border-t border-line"><td className="py-1">{short(d.day)}</td><td>{egp(d.revenue)}</td><td>{d.orders}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
