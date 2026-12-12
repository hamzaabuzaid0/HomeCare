// Proxy: runs before every page request.
// Its only job: if the address has no language (e.g. "/" or "/p/baby-nasal-aspirator"),
// send the visitor to the right language version (/ar/... or /en/...).
import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, isLocale, type Locale } from "@/i18n";

function preferredLocale(request: NextRequest): Locale {
  // 1. A language the visitor chose before with the language switch
  const saved = request.cookies.get("locale")?.value;
  if (saved && isLocale(saved)) return saved;

  // 2. The browser's language: English only if it is preferred over Arabic
  const header = request.headers.get("accept-language") ?? "";
  const languages = header.split(",").map((part) => part.trim().slice(0, 2).toLowerCase());
  const firstKnown = languages.find((code) => code === "ar" || code === "en");
  return firstKnown === "en" ? "en" : defaultLocale;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const firstSegment = pathname.split("/")[1] ?? "";
  if (isLocale(firstSegment)) return; // already /ar/... or /en/...

  const url = request.nextUrl.clone();
  url.pathname = `/${preferredLocale(request)}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  // Skip the API (Paymob callbacks), Next.js internals, images, files with an extension (favicon.ico, robots.txt, sitemap.xml…)
  // and the address BotID (bot protection) uses on our site, which starts with 149e9513
  matcher: ["/((?!api|_next|images|149e9513-|.*\\.[\\w]+$).*)"],
};
