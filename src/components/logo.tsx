import type { Locale } from "@/lib/format";

/** HomeCare logo: a house with a heart inside, plus the name in the current language. */
export function Logo({ locale }: { locale: Locale }) {
  return (
    <span className="inline-flex items-center gap-2 text-primary-800">
      <svg viewBox="0 0 32 32" className="size-8" aria-hidden="true">
        <path d="M16 3 3 13.5V29h26V13.5L16 3Z" fill="currentColor" />
        <path
          d="M16 25s-6.5-4-6.5-8.4A3.6 3.6 0 0 1 16 14.4a3.6 3.6 0 0 1 6.5 2.2C22.5 21 16 25 16 25Z"
          fill="#f7e4dd"
        />
      </svg>
      <span className="text-xl font-bold tracking-tight">{locale === "ar" ? "هوم كير" : "HomeCare"}</span>
    </span>
  );
}
