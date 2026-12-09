// Server-side helpers: read the current language from the URL (/ar/... or /en/...).
// next/root-params only works in Server Components, so this file can never end up in browser code.
import { lang } from "next/root-params";
import { notFound } from "next/navigation";
import { dictionaries, isLocale, type Locale } from "./index";

export async function getLocale(): Promise<Locale> {
  const value = await lang();
  if (!isLocale(value)) notFound();
  return value;
}

export async function getDictionary() {
  return dictionaries[await getLocale()];
}
