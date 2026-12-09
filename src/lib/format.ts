export type Locale = "ar" | "en";

/**
 * Format a price in Egyptian pounds.
 * We use Western digits (0-9) in both languages: most Egyptian stores do,
 * and they're easier to compare with prices on other sites and to read over the phone.
 *   formatPrice(995, "ar") → "995 ج.م"
 *   formatPrice(995, "en") → "EGP 995"
 */
export function formatPrice(amount: number, locale: Locale): string {
  const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(amount);
  return locale === "ar" ? `${number} ج.م` : `EGP ${number}`;
}
