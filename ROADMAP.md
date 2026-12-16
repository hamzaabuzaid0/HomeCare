# HomeCare — Medical Equipment Store: Build Roadmap

> A learn-by-building plan for a real e-commerce website, from an empty folder to a live domain.
> Claude writes the code and explains it; you make the decisions, handle the accounts, and learn along the way.

**Started:** 2026-12-09 · **Status:** Phase 10 ✅ live (automatic tests on every upload; trying it with friends and family is left) · live demo at https://home-care-steel.vercel.app → Phase 11 ✅ live (nightly backups, Sentry alarms, visitor counts, trial database, load test fixes) → next: Phase 12, domain and go-live · **Goal:** learn to build any professional website from scratch, without needing Shopify, by building one complete, secure store (real products, Egypt, Arabic + English) all the way to a real domain.

> This is a **learning project**: no real business is launching. Everything is built to real-world standards, so the same skills and code work for future client sites.

---

## 1. How we'll work together

| Who | Does what |
|---|---|
| **Claude** | Writes code, designs the database, sets up tools, runs tests, reviews security, explains *why* each thing exists |
| **You** | Make business decisions, create accounts (GitHub, hosting, Paymob, domain), enter passwords/API keys, pay for the domain, review and approve |
| **Friends & family** | Click through the test site and tell us what's confusing (free usability testing) |

**Rules of the journey**
1. **Every phase ends with a "What you learned" recap** — short, in plain language.
2. **You never paste secrets (passwords, API keys) into the chat.** Claude shows you which file to put them in, you type them yourself.
3. **Nothing goes public until you say so.** We build on your computer first, then on a private test ("staging") website, then live.
4. **Ask "why?" any time.** The point is for you to understand it, not just to have it.

---

## 2. What a real store website needs (the full checklist)

### Customer side (the "storefront")
- Home page, category pages, search, filters (brand, price, type)
- Product pages: photos, specs, PDF manuals, warranty, stock status, "how to use" notes for families
- Cart and checkout, with delivery fees by governorate (Cairo, Giza, Alexandria…) and prices in **EGP incl. 14% VAT**
- Payment options Egyptians actually use: **Cash on Delivery**, cards (Visa/Mastercard/Meeza), mobile wallets (Vodafone Cash etc.), Fawry, and maybe installments (valU) — through **Paymob**, so card numbers never touch our server
- **Guest checkout with phone number** (many customers won't create an account), plus optional accounts: log in, order history, saved addresses
- Order confirmation by email **and SMS/WhatsApp**
- **"Needs prescription" flag** on items that legally need one
- Contact page, FAQ, floating WhatsApp button
- Legal pages: Privacy Policy (Egypt's Data Protection Law 151/2020), Terms, Returns & Refunds (hygiene items usually non-returnable), Delivery, Medical disclaimer
- **Arabic + English** from day one, with proper right-to-left (RTL) layout for Arabic

### Business side (the "admin dashboard")
- Add / edit products, photos, prices, stock levels
- View and manage orders (paid → packed → shipped → delivered → refunded)
- Manage customers; confirm Cash-on-Delivery orders by phone before shipping (reduces fake orders)
- Discount codes
- Simple sales reports
- Staff roles (owner vs. employee), with two-factor login for admins

### Invisible but essential
- **Security** — see section 4
- **Speed** — fast page loads, optimised images, content delivery network (CDN)
- **SEO** — Google can find and understand the products (titles, descriptions, sitemap, product structured data)
- **Accessibility** — usable with screen readers and keyboard; important for elderly and disabled customers, who are a big part of a home-care audience
- **Analytics** — how many visitors, what they buy, where they drop off (privacy-friendly)
- **Backups** — the database is copied automatically and we've actually tested restoring it
- **Monitoring** — we get alerted if the site breaks or throws errors
- **Email deliverability** — order emails land in the inbox, not spam (SPF, DKIM, DMARC)

---

## 3. The technology we'll use (and why)

| Piece | Choice | Why | Cost while building | Cost when live |
|---|---|---|---|---|
| Language | **TypeScript** | JavaScript with type checking — catches mistakes before they reach customers | Free | Free |
| Framework | **Next.js** (React) | One project holds both the website *and* the backend; huge community; great for SEO | Free | Free |
| Database | **PostgreSQL** (hosted on Neon or Supabase) | Reliable, industry standard, handles money and orders safely | Free tier | $0–25/mo |
| Database toolkit | **Prisma** | Write database code safely in TypeScript; prevents SQL injection | Free | Free |
| Login system | **Better Auth** (or Auth.js) | Proven library — we don't invent our own password security | Free | Free |
| Payments | **Paymob** (test/sandbox mode) + Cash on Delivery | Stripe doesn't support Egyptian businesses. Paymob is Egypt's most common gateway (cards, wallets, Fawry, installments) and has a test mode with fake cards | Free | ~2.75% + small fee per online sale; COD is free |
| Shipping | **Bosta** (or Mylerz/Aramex) — later | Egyptian courier with an API: create shipments and track them automatically | Free | Per shipment |
| Languages | **Built-in Next.js i18n** (`[lang]` folder + our own dictionaries; chosen over next-intl in Phase 4) | Arabic/English text, RTL layout, `/ar` and `/en` page addresses for Google | Free | Free |
| Product images | **Cloudinary** or **Cloudflare R2** | Fast, resized, optimised images | Free tier | $0–5/mo |
| Emails | **Resend** | Order confirmations, password resets | Free tier | $0–20/mo |
| Styling | **Tailwind CSS** + **shadcn/ui** | Fast to build, consistent, accessible components | Free | Free |
| Hosting | **Vercel** | Push code → site updates automatically | Free | Free for a learning project; ~$20/mo for a real business (commercial use needs Pro) |
| Code storage | **GitHub** | History of every change, backup, automatic checks | Free | Free |
| Error monitoring | **Sentry** | Tells us when something breaks for a customer | Free tier | Free tier |
| Domain + DNS | **Cloudflare** | Domain at cost price, free DDoS protection and SSL | — | ~$10–15/yr |

**Your cost for this learning project:** about **$0 + the domain (~$10–15/year)**.
**For a real client store later:** roughly $20–50/month, versus Shopify's ~$39–105/month plus paid apps plus transaction fees. In exchange, *we* are responsible for security and upkeep. That's the skill this project teaches.

**Plan B:** if building the admin dashboard from scratch becomes too much, we can swap the backend for **Medusa.js** (a free, open-source "Shopify engine") while keeping our own storefront. We'll decide at the end of Phase 4.

---

## 4. Security plan (built in from day one, not bolted on at the end)

We follow the **OWASP Top 10** — the industry's list of the most common ways websites get hacked.

| Threat | What it means | How we stop it |
|---|---|---|
| Stolen card data | Hackers grab payment info | We **never** see or store card numbers. Paymob's hosted payment page handles them, which keeps us out of most PCI compliance work |
| Price tampering | Someone edits the price in their browser to 1 EGP | Prices and totals are **always recalculated on the server** from the database |
| Fake payment confirmations | Someone pretends a payment succeeded | Paymob callbacks are **HMAC-verified**; orders are marked paid only by Paymob's signed message |
| Fake COD orders | Bots or pranksters place cash orders | Phone-number verification (OTP) or manual confirmation call, rate limits, bot protection |
| Password leaks | Database stolen → passwords exposed | Passwords hashed with **argon2/bcrypt** by the auth library; never stored in plain text |
| Brute-force logins | Bots guessing passwords | **Rate limiting**, account lockout, **2FA for admins** |
| SQL injection | Malicious text that runs database commands | Prisma uses parameterised queries; **all input validated with Zod** |
| XSS (cross-site scripting) | Malicious scripts injected into pages | React escapes output by default + **Content Security Policy** headers |
| CSRF | Tricking a logged-in user's browser into actions | SameSite cookies + CSRF protection in forms |
| Admin takeover | Someone reaches the dashboard | **Role-based access** checked on the server for every admin action, 2FA, audit log |
| Leaked secrets | API keys pushed to GitHub | Secrets live only in `.env` files (git-ignored) and the host's secret settings; GitHub secret scanning |
| Vulnerable packages | A library we use has a known hole | `npm audit` + **Dependabot** automatic update alerts |
| Data loss | Database deleted or corrupted | Automatic daily backups + a **tested** restore |
| DDoS / bots | Site flooded with traffic | Cloudflare in front of the site, bot protection on forms (Turnstile) |
| Privacy law | Collecting data you don't need | Collect the minimum; **no medical/health data** (prescriptions are checked, not stored long-term); Privacy Policy following Egypt's Law 151/2020 |

**Before launch** we run a full security review (Claude's `/security-review` + a manual checklist) and fix everything it finds.

## 5. Scalability plan (honest version)

A new medical-equipment store will have tens to hundreds of visitors a day, not millions. So we **design it right without over-engineering**:
- **Stateless server** — any number of copies can run at once; Vercel adds them automatically under load
- **CDN + caching** — product pages are pre-built and served from servers near the customer
- **Optimised images** — the #1 cause of slow shops
- **Database indexes and pagination** — lists stay fast with 10 products or 10,000
- **Background jobs** for slow work (emails, stock syncing) so checkout stays fast
- **Clear upgrade path** — if traffic grows, we upgrade the database plan; no rewrite needed

---

## 6. The phases

Each phase lists what gets built, what **you** need to do, and what you'll learn. Hours are **your time at the computer working with Claude**, including learning and testing — for a complete beginner.

### Phase 0 — Set up your workshop · *~3–4 h*
- ✅ Already installed: Node.js 24, Git, VS Code
- Create a GitHub account (**you**) and connect it to Git
- Learn the basics: terminal, folders, Git commits, what "frontend / backend / database" mean
- Create the project skeleton and make the first commit
- **You'll learn:** how a web project is organised, version control, how the pieces of a website talk to each other

### Phase 1 — Discovery: decide what we're building · *~4–6 h*
- ✅ Decided: Egypt · Arabic + English · patients and families (B2C)
- ✅ Real products added: 8 items in `products/`, organised into [`products/catalog.json`](products/catalog.json) (4 categories, 295–995 EGP)
- ⏳ Fix the catalogue's review notes (waiting on your answers; doesn't block the next phases)
- ✅ Researched Egyptian competitors: marketplaces, pharmacy chains, Instagram shops
- ✅ Looked up the basics of the **Egyptian Drug Authority (EDA)** rules
- ✅ Wrote [`docs/requirements.md`](docs/requirements.md): personas, must-have vs. later, business rules
- **You'll learn:** requirements, scope, why "MVP" (minimum viable product) matters

### Phase 2 — UX & design · *~10–15 h*
- Site map and user journeys (e.g. "a daughter buying a wheelchair for her father on her phone, paying cash on delivery")
- Wireframes for the key pages, mobile first (most Egyptian shoppers are on phones)
- Visual design: logo, colours, Arabic + English fonts, reusable components (Claude can build these in Figma)
- Accessibility check: large text, clear buttons, good contrast for older users
- Optional: show it to your uncle for an expert opinion
- **You'll learn:** UX thinking, design systems, mobile-first design, designing for RTL

### Phase 3 — Foundation: database and project setup · *~8–12 h*
- Design the database: products (Arabic + English names), categories, variants, stock, customers, addresses (governorate/city), carts, orders, payments, admin users
- Set up PostgreSQL, Prisma, environment variables, code formatting and linting
- Seed the database with sample products
- **You'll learn:** how data is structured (tables, relationships), what a backend actually does, environments (development / staging / production)

### Phase 4 — Storefront: browsing products · *~15–22 h*
- Layout, header, footer, navigation, mobile design
- Arabic/English language switch with RTL layout
- Home, category, search (works in both languages), filters, product detail pages
- Image handling, SEO basics for every page
- **You'll learn:** React components, server vs. client rendering, responsive design, internationalisation (i18n), SEO
- 🔀 Decision point: custom admin vs. Medusa.js (Plan B)

### Phase 5 — Customer accounts · *~8–12 h* · ⏭️ moved to "later" (v1 uses guest checkout, see requirements)
- Register, log in, email verification, password reset
- Account page: profile, addresses, order history
- **You'll learn:** authentication vs. authorisation, sessions and cookies, password hashing

### Phase 6 — Cart, checkout & payments (test mode) · *~15–20 h*
- Cart (works for guests and logged-in users), delivery fee by governorate, VAT
- **Cash on Delivery** flow (the most-used option in Egypt)
- **Paymob** in **test mode**: pay with Paymob's test cards and test wallet
- Callbacks: an online order is marked paid only when Paymob's verified message confirms it
- Stock decreases on purchase; prevents overselling
- **You'll learn:** how online payments really work, webhooks/callbacks, why the server is the source of truth

### Phase 7 — Admin dashboard · *~15–22 h* · split in two parts · ✅
- **Part 1 ✅:** Better Auth login (no public sign-up), mandatory 2FA, owner/staff roles, rate limiting, orders (paginated list, search, workflow, cancel/return with restock, cash collected), products (price/stock/visibility with conflict protection), staff accounts (add / remove access), audit log
- **Part 2 ✅:** add new products with photo upload (Vercel Blob), customers list, discount codes, sales dashboard
- Protected admin area with roles and 2FA
- Product, stock, order, customer and discount management
- COD workflow: new → confirmed by phone → shipped → delivered → cash collected
- Basic sales dashboard
- **You'll learn:** CRUD (create/read/update/delete), access control, building internal tools

### Phase 8 — Emails & notifications · *~4–6 h* · ✅
- Order confirmation, shipped, password reset (in the customer's language)
- SMS/WhatsApp order updates (test mode)
- Admin alert on new orders
- **You'll learn:** transactional email, SMS/WhatsApp APIs, message templates

### Phase 9 — Security hardening · *~8–12 h*
- Go through section 4 item by item and prove each protection works
- Security headers, rate limits, bot protection, dependency audit
- Run a security review; fix findings
- ✅ Done and live (see `docs/learning/phase-9-security.md`)
- **You'll learn:** how attackers think, and how to defend

### Phase 10 — Quality: testing, speed, SEO, accessibility · *~12–18 h*
- Automated tests: unit tests (Vitest) and end-to-end tests that click through a real purchase (Playwright)
- GitHub Actions: tests run automatically on every change
- Lighthouse scores for performance, accessibility, SEO
- **Usability testing with friends and family** on the staging site (ideally an older relative too)
- 🔨 Built: 260 rule tests, 93 browser tests, the GitHub recipe, lighter photos (see `docs/learning/phase-10-quality.md`)
- ✅ Tests run on GitHub on every upload, and Vercel waits for them before updating the live site
- ⏳ Left: try the store with friends and family
- **You'll learn:** why tests save you, CI/CD, performance tuning

### Phase 11 — Deployment & staging · *~6–10 h*
- Deploy to Vercel as a private **staging** site
- Production database, backups, error monitoring (Sentry), analytics
- Write a "runbook": what to do if the site goes down, how to restore a backup
- 🔨 Built on the branch `phase-11-safety`: nightly locked backups (rehearsed), Sentry error and uptime alarms, visitor counts without cookies, a separate trial database, a load test with two fixes, emergency guide `docs/runbook.md` (see `docs/learning/phase-11-safety.md`)
- ✅ Live since 2026-12-15. First backup made by hand, downloaded, opened with the key on the laptop: identical to the live store
- **You'll learn:** hosting, environment variables in production, monitoring

### Phase 12 — Domain & go-live · *~4–6 h*
- **You** buy the domain (Cloudflare Registrar) — Claude guides every click
- Connect DNS, automatic HTTPS, `www` redirect
- Business email + SPF/DKIM/DMARC so emails don't land in spam
- Final launch checklist → 🚀
- 🔨 Done without a domain (2026-12-15/16): 7 legal and trust pages in Arabic and English (about, contact, FAQ, returns, privacy policy under Law 151/2020, terms, medical disclaimer), and the step-by-step `docs/launch-checklist.md` for the day you buy a domain. ⏳ Left: buying the domain (you decided: not now) and following that checklist
- **You'll learn:** DNS, SSL certificates, email authentication, launch procedure

> **Live, but not selling:** the site will be on a real domain with payments kept in **test mode** and a clear "demo store, not taking real orders" banner. That completes the whole journey without a registered business. It also makes a strong **portfolio piece** for future clients. Real payments would need a registered company, Paymob account verification and a lawyer's review of the legal pages.

---

## 7. Timeline

| Phase | Hours |
|---|---|
| 0 · Setup | 3–4 |
| 1 · Discovery | 4–6 |
| 2 · UX & design | 10–15 |
| 3 · Foundation | 8–12 |
| 4 · Storefront | 15–22 |
| 5 · Accounts | 8–12 |
| 6 · Cart & payments | 15–20 |
| 7 · Admin | 15–22 |
| 8 · Emails | 4–6 |
| 9 · Security | 8–12 |
| 10 · Quality | 12–18 |
| 11 · Deployment | 6–10 |
| 12 · Domain & launch | 4–6 |
| **Total** | **≈ 110–165 hours** |

| If you put in… | Ready to go live in about… |
|---|---|
| 10 h/week (evenings) | **3–4 months** |
| 20 h/week (serious part-time) | **6–8 weeks** |
| 40 h/week (full-time) | **3–4 weeks** |

**Things that can stretch it:** Arabic/RTL polish, gathering product data and photos, and the healthy kind: taking extra time to understand things. (B2B quotes were dropped, which roughly balances out the extra Arabic work.)

**Milestones you'll feel:**
- End of Phase 4 → you can browse a real-looking store on your laptop
- End of Phase 6 → you can "buy" something with a test card and see the order in the database
- End of Phase 11 → a link you can send friends and family to test
- End of Phase 12 → your own domain, live on the internet

---

## 8. Decisions & open questions

**Decided (2026-12-09)**
- ✅ Purpose: learning project to master building websites without Shopify. No real business launch.
- ✅ Country: **Egypt** (EGP, 14% VAT, Paymob + Cash on Delivery)
- ✅ Languages: **Arabic + English** (RTL from day one)
- ✅ Customers: **patients and families** (B2C only)

- ✅ Products: 8 small home-health and baby-care devices (massagers, nasal aspirators, breast pump, water flosser, nail file, pill organiser). No prescription-only items, no large items, so standard courier delivery works.

**Still open**
1. **Catalogue fixes**: see `reviewNotes` in `products/catalog.json` (p7 and p8 photos don't match their descriptions)
2. **Brand name**: "HomeCare" as a working name for now

---

## 9. Progress log

| Date | Phase | What happened |
|---|---|---|
| 2026-12-09 | 0 | Roadmap written. Node.js, Git and VS Code confirmed installed. |
| 2026-12-09 | 0 | Reframed as a learning project. Decided on Egypt, Arabic + English, B2C. Switched payments from Stripe to Paymob + COD. |
| 2026-12-09 | 1 | Product data received (8 items). Built `products/catalog.json` with Arabic + English names, categories, prices and review notes. |
| 2026-12-09 | 0 | Next.js 16 project created, placeholder home page reads the catalogue, Git repo + first commit, learning notes in `docs/learning/`. |
| 2026-12-09 | 0 ✅ | Pushed to GitHub (private repo `hamzaabuzaid0/HomeCare`). **Phase 0 complete.** |
| 2026-12-09 | 1 ✅ | Competitor + payments + EDA research, `docs/requirements.md` written. MVP = guest checkout (customer accounts moved to later). Product questions still open. **Phase 1 complete.** |
| 2026-12-09 | 2 ✅ | Site map + journeys, mobile wireframes, design tokens (teal + coral, IBM Plex Sans Arabic), components (Button, Badge, Field, RadioCard, ProductCard, TrustStrip, Logo), `/styleguide` page, contrast + mobile + a11y checks. Product photos copied to `public/images/products` (p6 cropped). **Phase 2 complete.** |
| 2026-12-09 | 3 ✅ | Neon PostgreSQL (Frankfurt) connected, first migration (7 tables), seeded 8 products / 4 categories / 27 governorates, home page reads products from the database with 1-hour caching. Neon CLI installed; Neon agent plugin skipped until Phase 11. **Phase 3 complete.** |
| 2026-12-09 | 4 ✅ | Arabic + English storefront under `/ar` and `/en` (built-in Next.js i18n, chosen over next-intl). Home, category (with sorting), product (features, specs, WhatsApp, related), search (Arabic-aware), delivery fees, cart placeholder, 404. Header, footer, demo banner, floating WhatsApp. SEO: titles, sitemap, robots (hidden until launch), Google product data. 50 pages pre-built. **Phase 4 complete.** |
| 2026-12-09 | 6 🟡 | Cart in the browser (max 5 per item, limited by stock), checkout with server-side validation (zod), Cash on Delivery orders saved in one transaction that lowers stock and blocks overselling, confirmation page HC-2026-000001. Paymob test-mode code written from their docs (intention, HMAC-verified return + webhook, restock on failure); not yet tested, needs the user's Paymob test keys. `npm run db:reset-demo` resets orders and stock. |
| 2026-12-10 | 6 ✅ | Paymob test account connected (card integration). Tested: paid card order → PAID + stock down; declined/abandoned payment → auto-cancelled after 75 min + stock back (Paymob reports declines only via webhook, which needs a public address). Safety net for money arriving after cancellation. **Phase 6 complete** (webhook activates in Phase 11). |
| 2026-12-11 | 11 (early) | Deployed early to **Vercel** (free Hobby plan, Frankfurt region) at https://home-care-steel.vercel.app, auto-deploys on every push to main. Database via Neon's pooled connection. Live tests: paid card order → PAID + stock down; declined card → cancelled by Paymob's **webhook** within a minute + stock back; fake payment messages rejected (HMAC). Still hidden from Google. |
| 2026-12-11 | 7 🟡 | **Part 1 done.** Better Auth (scrypt passwords, httpOnly session cookie, public sign-up disabled), mandatory TOTP 2FA with backup codes, owner/staff roles checked on the server for every page and action, login rate limiting stored in the database (works on Vercel), admin in Arabic + English. Orders: paginated + indexed list, search by number/phone/name, workflow NEW→CONFIRMED→SHIPPED→DELIVERED, cancel/return with reason + restock, cash collected, two-admins-at-once protection. Products: owner edits price/stock/visibility, lost-update protection, shop updates instantly. Staff: add, remove access (signs out everywhere). Audit log of every change. Added the missing index for expiring unpaid orders. Tested end to end with temporary accounts (deleted afterwards). |
| 2026-12-11 | 7 ✅ | **Part 2 done.** Discount codes (% or EGP off, minimum order, start/end dates in Cairo time, usage limit counted inside the order transaction so a one-use code can't be used twice at the same moment; given back on cancel/return). Customers list grouped by mobile number (one GROUP BY query, paginated). Sales dashboard (today/7/30 days, daily chart, best sellers, needs attention: orders to confirm, low stock, refunds) + "mark as refunded". New products with photos: shrunk to WebP in the browser, checked by their first bytes on the server, stored in Vercel Blob (public, Frankfurt), start hidden. Staff can see codes and customers but not sales. Tested end to end, test data deleted. |
| 2026-12-11 | 8 ✅ | Every message is saved first in a **Message outbox** table, then sent in the background (`after()`); a unique key per order+event+channel stops duplicates, failed sends keep the error and can be retried from the new admin **Messages** page (with a safe sandboxed email preview). Emails via **Resend** in the customer's language (placed, paid, shipped, delivered, cancelled with reason). Owner gets a **Telegram** alert for every new order (COD at once, card when paid). **WhatsApp** click-to-send on each order (message built on the server, logged with who sent it). Owner can **set a new password** for staff (signs them out everywhere; password never logged). Tested end to end with Resend's test inbox and a real Telegram bot; test data deleted. |
| 2026-12-12 | 9 🟡 | Security audit, then fixes: order limits (5/hour per phone, 20/hour per address) and wrong-code limits counted in the database, Vercel BotID at checkout, security headers (CSP with pages still pre-built), login library reduced to the addresses we use, paid amount checked against the order, package warnings 7 → 0 through overrides. All attacks in the notes were tried and blocked. |
| 2026-12-12 | 9 ✅ | Live on Vercel: the bot check refuses a robot order and lets normal ones through. Resend and Telegram keys saved again as **Secret** (nobody can read them back), then tested with one live order: email and alert both sent, test order deleted. **GitHub Dependabot alerts** on, 0 open. Admin sign-in now says when it ran out of time instead of "wrong code". |
| 2026-12-12 | 10 ✅ | Tests: 260 rule tests (Vitest) and 93 browser tests (Playwright) on a practice store with its own database and a fake outside world. They found 6 real bugs (time zones, New Year order numbers, a 5-per-product limit split over two lines, double email on Retry, an English-only 404, keyboard traps). AVIF photos, one font weight fewer. GitHub runs all tests on every upload, and Vercel waits for them before updating the live site. **Phase 10 live**; trying it with friends and family is left. |
| 2026-12-12 | 11 🟡 | Nightly backup on GitHub: copied with a read-only login, proved by opening it in a fresh database, locked with the owner's key, kept 90 days; photos weekly. Full rehearsal passed. Sentry for errors (reports built only from what we keep, no customer data, no internet addresses) and an uptime check every 5 minutes. Not live yet. |
| 2026-12-13 | 11 🟡 | Vercel Web Analytics (no cookies; admin pages not counted, order links and searches removed). Trial versions got their own Neon database (`homecare_trial`); the build stops if a trial version points anywhere else. Proven with a test order: the real database stayed the same. |
| 2026-12-15 | 11 🟡 | Load test on the practice store: orders and stock always correct (200 people for the last 20 items → exactly 20 sold), but category pages took 5.5 s with 200 shoppers and 2 of 15 orders failed with 500. Fixes: category pages are now built once and sorted in the browser (0.3 s), orders wait up to 10 s for the database (0 of 96 failed). Search is now the slowest page under heavy load. Phase 11 notes written. |
| 2026-12-15 | 11 ✅ | Merged to main and live: Sentry on for the live store, visitor counts running, category pages served ready-made. Nightly backup switched on; first run by hand (1 min 16 s), downloaded and opened with the owner's key on the laptop: every table matched the live database. **Phase 11 complete.** |
| 2026-12-16 | 12 🟡 | No domain for now (your decision). Built 7 legal and trust pages in Arabic and English, linked from every footer and listed in the sitemap, with rule and browser tests (290 + 104 passing). Wrote `docs/launch-checklist.md`: buy, connect, test, emails (SPF/DKIM/DMARC), alarms, Google, in about an hour. |
