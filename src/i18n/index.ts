// Languages: the single place that knows which languages exist and how to get their text.
import { ar } from "./ar";
import { en, type Dictionary } from "./en";

export const locales = ["ar", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "ar";

export const dictionaries: Record<Locale, Dictionary> = { ar, en };

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}

export function direction(locale: Locale): "rtl" | "ltr" {
  return locale === "ar" ? "rtl" : "ltr";
}

/** Fill {placeholders}: fill("Only {count} left", { count: 3 }) → "Only 3 left" */
export function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));
}

export type { Dictionary };
