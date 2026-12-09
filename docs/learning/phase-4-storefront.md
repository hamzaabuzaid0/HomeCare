# Phase 4: The storefront (what customers see)

## 1. Two languages, one set of pages

Every page lives inside the folder `src/app/[lang]/`. The square brackets mean **"this part of the address is a variable"**:

| Address | `lang` is | Direction |
|---|---|---|
| `/ar/p/baby-nasal-aspirator` | `ar` | right-to-left |
| `/en/p/baby-nasal-aspirator` | `en` | left-to-right |

So we write each page **once**, and it works in both languages.

All the text lives in two **dictionaries**: `src/i18n/ar.ts` and `src/i18n/en.ts`. A page asks for `t.product.addToCart` and gets "أضف للسلة" or "Add to cart". TypeScript checks that both files have the same keys, so a missing translation is caught before the site goes live.

**We chose Next.js's built-in way over the next-intl library.** It means less code we don't own, and you can see exactly how it works.

## 2. The proxy: the doorman

`src/proxy.ts` runs **before** every page. When someone visits an address with no language, like `/` or a link shared without `/ar`, it sends them to:
1. the language they picked before (saved in a `locale` cookie by the language switch), or
2. English, if their browser prefers English over Arabic, or
3. Arabic (the default).

## 3. Server components vs. client components

| | Server component (the default) | Client component (`"use client"`) |
|---|---|---|
| Runs on | our server | the visitor's browser too |
| Can | read the database, use secrets | react to clicks, read the current address |
| Sends to the browser | only finished HTML | HTML **plus** JavaScript |
| Examples here | every page, header, footer, product card | language switch, add-to-cart button |

Rule of thumb: **stay on the server unless you need clicks or browser-only information.** Less JavaScript means faster phones.

## 4. Pre-built pages and caching

`npm run build` creates **50 ready-made pages**: every product, category and info page, in both languages. A visitor gets a finished file instantly, without waiting for the database.

- **Revalidate 1h**: in the background, about once an hour, Next.js rebuilds pages with fresh data (new prices, stock).
- **Partial prerender (◐)**: the search page is pre-built **except** the results. Those depend on what you typed (`?q=…`), so they're filled in when you visit. `<Suspense>` marks that "filled in later" part.
- **Real 404s**: unknown addresses (`/ar/p/nope`) get a friendly page **and** the "404 Not Found" status, so Google drops removed products.

## 5. SEO: being found on Google

- **Title and description** for every page (`generateMetadata`): this is the blue link and grey text in Google results.
- **`hreflang` alternates**: tell Google that `/ar/p/x` and `/en/p/x` are translations of the same page.
- **Product structured data (JSON-LD)**: hidden data that says "this is a product, price 395 EGP, in stock". It can make the price appear directly in Google.
- **`/sitemap.xml`**: the list of all pages for search engines.
- **`/robots.txt`**: currently says **"don't index"** because it's a demo. At launch we set `SITE_INDEXABLE=true`.
- **Open Graph**: controls the preview card when someone shares a product link on WhatsApp or Facebook.

## 6. Small details that make it feel professional

- **Arabic-aware search:** typing `اطفال` finds `أطفال`. We "normalize" letters (أ/إ/آ → ا, ة → ه, ى → ي) and remove diacritics before comparing.
- **Logical sides:** `start`/`end` instead of `left`/`right`, so the WhatsApp button and badges flip automatically in Arabic.
- **Accessibility:** big tap targets (44px+), labels for screen readers on icon buttons, breadcrumbs, proper table headers on the delivery page.
- **Unconfirmed specs are hidden.** Anything marked "to confirm" never reaches customers.
- **The demo banner** on every page makes it clear that no real orders are accepted.

## Settings you can change (in `.env.local`)

| Setting | What it does |
|---|---|
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | Store's WhatsApp number, e.g. `201001234567`. While empty, the button opens WhatsApp's "send to…" screen. |
| `NEXT_PUBLIC_SITE_URL` | The site's address; becomes the real domain in Phase 11 |
| `SITE_INDEXABLE` | `true` only at launch |

`NEXT_PUBLIC_` means "visible to the browser". **Never** use that prefix for passwords or keys.

## ✅ What you learned in Phase 4
- Dynamic routes (`[lang]`, `[slug]`) and how one file serves many pages
- Translations with dictionaries, plus RTL/LTR
- The proxy (redirects before a page loads)
- Server vs. client components
- Pre-building, revalidation, Suspense and partial prerendering
- SEO basics: metadata, sitemap, robots, structured data, hreflang
