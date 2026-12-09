import type { Locale } from "@/i18n";

export type { Locale };

/**
 * Format a price for display. Takes PIASTERS (the way we store money everywhere),
 * and only divides by 100 here, at the very last moment.
 * We use Western digits (0-9) in both languages: most Egyptian stores do,
 * and they're easier to compare with prices on other sites and to read over the phone.
 *   formatPrice(99500, "ar") → "995 ج.م"
 *   formatPrice(99550, "en") → "EGP 995.50"
 */
export function formatPrice(piasters: number, locale: Locale): string {
  const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(piasters / 100);
  return locale === "ar" ? `${number} ج.م` : `EGP ${number}`;
}
