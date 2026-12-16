# Launch checklist: the day you buy a domain

Follow this from top to bottom on the day you buy your own address (for example `homecareegypt.com`). It takes about **1 hour**, most of it waiting. You can also give this file to Claude and say "let's do the launch checklist".

**You do:** buy the domain and click the buttons in Vercel, Resend and Sentry. **Claude does:** everything in the code, the checks, and tells you what to click.

---

## Before the day (5 minutes)

- [ ] **Pick the name.** Short, easy to say on the phone, `.com` if possible. Check it is free in [Vercel → Domains](https://vercel.com/domains).
- [ ] **Check the yearly price,** not only the first-year price. Some endings cost $3 the first year and $40 after.
- [ ] **Decide one thing:** should Google show the store? The store is still a demo (test payments, banner on top). If yes, step 6 opens it to Google. If not yet, skip step 6.

---

## 1. Buy the domain (10 minutes, you)

1. [Vercel → Domains](https://vercel.com/domains) → search the name → **Buy**. Vercel asks for your card and your contact details. This part is yours: Claude doesn't type payment details.
2. Turn **auto-renew on**. If a domain runs out, someone else can buy it and your store's address is gone.

Why Vercel: the store already lives there, so Vercel connects the address to it by itself. No settings to copy between two websites.

## 2. Connect it to the store (5 minutes, you + Claude)

1. Vercel → **home-care** → Settings → **Domains** → Add → your domain.
2. Vercel offers to add `www.` too. Say yes, and choose: **`www.yourname.com` redirects to `yourname.com`**. One address for everyone is better for Google and for the login cookie.
3. Wait for the green ✓ next to both (usually 1 minute, up to an hour). The padlock (HTTPS) comes by itself.
4. Vercel → **Deployments** → the newest one → **⋯ → Redeploy**. The store now reads its new address.

**What follows the new address by itself**, because the code reads it from one place (`src/lib/site.ts`), which Vercel fills in with the shortest custom domain: the admin login, Paymob's "back to the store" link after paying, WhatsApp links, order emails, the sitemap and Google's product data.

**Good to know:** the old `home-care-steel.vercel.app` keeps working, but the **admin login only works on the new address** from now on (the login only trusts one address, on purpose).

## 3. Check the store on the new address (15 minutes, Claude, with you watching)

- [ ] Home, category, product, search, delivery and the 7 information pages open, in Arabic and English.
- [ ] **A cash-on-delivery order:** the thank-you page shows, the Telegram alert arrives.
- [ ] **A test card order** (Paymob test card): after paying, you land back **on the new address**, and the order says *Paid*.
- [ ] **Admin:** sign in with your 2FA code, open the order, cancel it (stock comes back).
- [ ] The automatic tests on GitHub are still green.

If anything fails here: Vercel → home-care → Settings → Domains → **remove** the domain. The store is back on the old address in a minute. Nothing else changes.

## 4. Emails from your own address (20 minutes, mostly waiting)

Right now order emails come from Resend's test sender, and they only reach **your own** inbox. With your domain they can reach every customer, from an address like `orders@yourname.com`.

1. [Resend → Domains](https://resend.com/domains) → **Add domain** → your domain, and pick a region in **Europe** (close to our servers in Frankfurt).
2. Resend shows a few DNS records (**SPF** and **DKIM**). They prove to Gmail and others that Resend is allowed to send for you. Claude adds them for you in Vercel → Domains → your domain → **DNS Records**.
3. Add one more record, **DMARC**: it tells other mail services what to do with fake emails that pretend to be you. Start gently:
   - Name `_dmarc`, type `TXT`, value `v=DMARC1; p=none;`
   - After a month without problems, Claude can change `p=none` to `p=quarantine` (fakes go to spam).
4. Back in Resend → **Verify**. Wait for "Verified" (minutes to a few hours).
5. Vercel → home-care → Settings → Environment Variables → `EMAIL_FROM` for **Production** = `HomeCare <orders@yourname.com>` → Redeploy.
6. Claude places a test order with a Gmail address. Check that the email arrives, **not in spam**, and in Gmail → ⋮ → *Show original*, that SPF, DKIM and DMARC all say **PASS**.

**Receiving emails** (customers writing *to* `info@yourname.com`) is a separate, optional step: a free forwarding service such as ImprovMX sends them on to your Gmail. Until then, the store only offers WhatsApp, which is fine.

## 5. Point the alarms to the new address (5 minutes, you)

- [ ] **Sentry → Uptime** (the monitor that checks the home page every 5 minutes) → Edit → change the address to `https://yourname.com/ar`.
- [ ] Wait for its first green check.

Visitor counts (Vercel Web Analytics), error reports and the nightly backup don't need any change.

## 6. Let Google find the store (optional, 10 minutes)

Only if you decided "yes" before the day.

1. Vercel → Environment Variables → `SITE_INDEXABLE` for **Production** = `true` → Redeploy. Claude then checks that `yourname.com/robots.txt` no longer says `Disallow: /`.
2. [Google Search Console](https://search.google.com/search-console) → Add property → **Domain** → your domain. Google shows one TXT record: add it in Vercel's DNS Records, then Verify.
3. Search Console → **Sitemaps** → add `sitemap.xml`.

It takes Google days to weeks to show a new site. That's normal.

## 7. Write it down (5 minutes, Claude)

- [ ] `docs/runbook.md`: the new address, and the line "admin login only on the new address".
- [ ] `ROADMAP.md`: Phase 12 done, the date, and the progress log. 🚀

---

## Still true after launch (don't forget)

- **Payments stay in Paymob's test mode.** Real payments need a registered company, Paymob's account check, and a lawyer's look at the legal pages. The banner "demo store" stays.
- **The legal pages** were written for a learning store. A real business must have a lawyer check them.
- **Renewal:** the domain renews every year on your card. If the card changes, update it in Vercel → Settings → Billing.
