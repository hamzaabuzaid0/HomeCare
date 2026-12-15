# Phase 11: Safety (backups, alarms, visitor counts, a trial copy, a load test)

**Goal:** when something goes wrong, we find out quickly, we can repair it, and nothing a customer trusted us with is lost.

Phase 10 made sure our *changes* don't break the store. Phase 11 is about everything else: the database breaks, someone deletes the wrong thing, the site goes down at night, or 200 people arrive at once.

---

## 1. Backups: three layers

A backup you have never opened is only a hope. So every layer has been tried for real.

| Layer | What it protects against | How far back | Where |
|---|---|---|---|
| **Neon's memory** | "I deleted the wrong order 10 minutes ago" | 6 hours, to the second | Neon itself |
| **Nightly copy** | Neon loses our database, or a mistake we notice days later | 90 days, one copy per night | GitHub (locked) |
| **Weekly photos** | The photo storage loses the product photos we uploaded | 30 days | GitHub |

Why not only Neon? Because **a backup must not live in the same place as the thing it protects.** If Neon has a bad day, its memory goes with it.

### How the nightly copy works

Every night at about 3 AM Cairo time, GitHub (`.github/workflows/backup.yml`):

1. **Copies** the live database, using a login that can only *read* (`backup_reader`). Even if this login leaked, nobody could change or delete anything with it.
2. **Proves the copy works**: it opens it in a brand-new empty database and counts and compares every table with the original. A copy that doesn't match is not kept, and GitHub sends you an email.
3. **Locks** it with your key (a tool called *age*). Locking uses the **public** half of the key (`backup/public-key.txt`, safe to publish). Opening needs the **private** half, which exists only on your laptop: `Documents\HomeCare backup key\`. Not even GitHub can read your backups.
4. **Keeps** it for 90 days.

**The private key is the weak point:** if your laptop dies and you have no other copy of that folder, every backup is a locked box without a key. Keep a copy on a USB stick or your phone.

How to open and use a backup: `docs/runbook.md`, section D. We rehearsed it from start to finish (`npm run test:backup`).

> **Status:** on since 15 December 2026. The first copy was made by hand, downloaded and opened with the key on the laptop: every table matched the live store (7 orders, 9 products, 27 governorates).

---

## 2. Alarms: Sentry

Before this phase, if the checkout broke at 2 AM, we would learn about it from an angry customer (or never). Now **Sentry** tells us:

| Alarm | When | How you hear |
|---|---|---|
| **Error** | Something breaks for someone, in the browser or on the server | Email, with the page and the reason |
| **Uptime check** | The live home page fails 3 checks in a row (one every 5 minutes) | Email "Downtime detected" |

What to do with each email: `docs/runbook.md`, section F.

### Privacy: build the report from what we want to keep

Error reports go to another company, so they must never contain a customer's name, phone, email, address or order link. The common approach is a list of things to *remove*, and that list is always missing something. We did the opposite (`src/lib/scrub.ts`): we build a **new** report from the few things we want to keep, and clean those too (emails become `[email]`, long numbers become `[number]`, order links become `/order/[id]`). We also told Sentry not to store visitors' internet addresses.

Errors from the trial version are marked `preview`, so you can tell them apart from the live store (`production`).

---

## 3. Visitor counts without spying

**Vercel Web Analytics** counts how many people visit and which pages they open. It uses no cookies and keeps no personal profile, so no "accept cookies" banner is needed.

Before a page view is counted, `src/lib/visits.ts` cleans it:

- **Admin pages** aren't counted: our own work isn't a visit.
- **Order links** become `/order/[id]`: whoever has that link can open the order.
- **Searches** are removed from the address (someone may search for a name). Only `utm_…` stays, which tells us which advert or post sent the visitor.

---

## 4. A trial copy that can't hurt the real store

Every upload to a branch other than `main` gets its own **trial version** on Vercel, behind a login, so we can try changes before customers see them.

The danger: at first the trial versions used the **real** database. A test order on a trial version would have been a real order, with real stock going down.

Now trial versions have their **own** database (Neon project `homecare-trial`), with the same tables and products. Two locks:

1. Vercel gives trial versions different `DATABASE_URL` values than the live store (Settings → Environment Variables: Production vs Preview).
2. Before a trial version is built, `prisma/prepare-trial.ts` checks that the database is really called `homecare_trial`. If it isn't, the build **stops**. So even if someone mixes up the keys, a trial version can't open the real database.

We proved it: a test order on the trial version went into the trial database, and the real one stayed exactly as it was (7 orders, stock 149).

**Still shared:** trial versions upload photos to the same photo storage as the live store.

---

## 5. Load test: what happens when many people come at once?

We let pretend shoppers loose on the practice store on the laptop (never on the live one). Each one opened pages, waited 1 to 3 seconds, and sometimes ordered.

**First run, and what it found:**

| Shoppers at once | Product page | Category page | Failed orders |
|---|---|---|---|
| 10 | 0.06 s | 0.06 s | 0 |
| 50 | 0.1 s | 0.1 s | 0 |
| 200 | 0.8 s | **5.5 s** | 0 |
| 500 | 6 s | **26 s** | **2 of 15** |

Two problems:

1. **Category pages were built again for every visitor.** They read the sort order from the address (`?sort=price-asc`) on the server, and the server can't know that ahead of time. Home and product pages are *ready-made*: built once, then handed out.
2. **Orders gave up too early.** When many orders arrive together, each waits for its turn at the database. Prisma gives up after 2 seconds by default.

**The fixes:**

1. The server now builds every category page **once**, in the normal order. Sorting happens in the shopper's browser (`src/components/product-sort.tsx`), which only reorders the cards already on the screen. The address still changes, so a shared link keeps its order.
2. Orders may wait up to 10 seconds (`src/lib/db.ts`). Waiting a few seconds is much better than an error message.

**After the fixes:**

| | Before | After |
|---|---|---|
| Category page, 200 shoppers | 5.5 s | **0.3 s** |
| Category page, 500 shoppers | 26 s | **0.03 s** |
| Category pages per second, one at a time | about 40 | about 267 |
| Failed orders, 500 shoppers | 2 of 15 | **0 of 96** |

**What never went wrong**, in any run: every confirmed order was saved, and stock went down by exactly the number sold. 200 people pressing "Place order" at once for the last 20 items: exactly 20 sold, 180 told "out of stock". The transaction from Phase 6 did its job.

Lesson: **measure before you fix.** We expected photos or the database to be the problem. It was one line that read `?sort=`.

---

## 6. Commands

| Command | What it does |
|---|---|
| `npm run backup:restore -- "file.sql.age"` | Opens a backup in a temporary database and shows what's inside. Changes nothing |
| `npm run test:backup` | The full rehearsal: copy, lock, open, compare, on practice data |
| `npm run backup:create-login` | A new read-only login for the backup (if the old one leaked) |
| `npm run backup:create-key` | A new key pair. Only if the old one is lost: older backups still need the old key |

---

## 7. Known limits (honest list)

- **The load test ran on one laptop**, which was also the database and the shoppers. Vercel can start several copies of the store, so the live site probably handles more, but we haven't measured that. Photos, card payments and the bot check weren't part of it.
- **Search is now the slowest page** under heavy load (about 17 s with 500 shoppers), because every search is different. At 50 shoppers it is fine.
- **Shared internet addresses:** the store allows 20 orders per hour from one address. Mobile networks can put many people behind one address, so on a very busy day some honest customers could be blocked.
- **The uptime check only looks at the home page.** If only the checkout breaks, the error alarm has to catch it.
- **The nightly copy can be up to 24 hours old.** Orders between the copy and the problem are in Telegram and Paymob, not in the backup.
- **Have the Sentry emails really reached your inbox?** Not checked yet.
