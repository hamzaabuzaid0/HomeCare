# Phase 10: Quality (tests, speed, accessibility)

**Goal:** be able to change the store without fear. A robot checks everything, every time, before customers see it.

## 1. Why automatic tests?

Every change can break something far away from it. Checking the whole store by hand (2 languages, phone and computer, every admin button) takes hours, so in real life nobody does it. A robot does it in about 7 minutes and never gets bored.

We have two kinds:

| | Rule tests | Browser tests |
|---|---|---|
| Question | "Is this rule right?" | "Can a person really do this?" |
| Example | 10 buyers for the last 3 pieces → 3 succeed | Open the shop, fill the cart, pay, see "thank you" |
| How many | 260 | 93 |
| Time | 30 seconds | 7 minutes |
| Tool | Vitest | Playwright (drives a real Chrome) |
| Where | `tests/rules/` | `tests/shop/`, `tests/admin/` |

Many fast tests, fewer slow ones: the fast ones check every strange case, the slow ones prove that all the pieces work together.

---

## 2. The practice store

Tests create orders, cancel them and change prices. They must **never** do that to the real store. So each run builds a complete second store:

- **A real database**, on this computer, in a temporary folder. Built with the same steps as the live one, thrown away afterwards.
- **A fake outside world** (`tests/practice/outside-world.ts`): it answers like Paymob, the email service, Telegram and the photo storage. It can also *pretend to be broken*, which you can't ask of the real ones.

**Locks, so a mistake can't reach the real store:**
1. Every real key is blanked out first, then replaced by a made-up one.
2. Any database that isn't on this computer is refused.
3. The practice website can't connect to the internet at all.

Lock 3 proved its worth: our first version had a hole. The part of Next.js that downloads photos used a different road than the one we had closed. *Close the whole wall, not the doors you happen to know.*

---

## 3. Real bugs the tests found

All of these were on the live store, and none of us had noticed:

| Bug | Why it happened |
|---|---|
| Orders between midnight and 4 AM landed on the **wrong day** in the sales chart | The database stores world time (UTC) but wasn't told so when converting to Cairo time |
| Orders in the first 2 hours of a new year got **last year's number** | The server lives in UTC, where it is still 31 December |
| You could order more than 5 of one product by **sending it on two lines** (not possible through the page, but possible for someone who writes their own request) | We checked each line, not the whole list |
| Pressing **Retry** twice at the same moment sent the email twice | Both presses saw "waiting", and both started |
| A mistyped address like `/ar/nope` showed a bare **English** error without a menu | Only missing *products* had our nice page |
| Keyboard users got stuck in the sales chart's 30 bars; some menus and the photo button had **no name** for screen readers | Invisible unless you can't see the screen |

Two lessons: **time zones** deserve their own tests, and the bugs hide at the edges (midnight, New Year, two clicks at once).

---

## 4. Speed

We measured first, and it was a surprise: photos and fonts were already quick. What cost points was the browser being busy starting up React and Next.js, which every site like ours needs. So we made only the safe improvements:

| Change | Effect |
|---|---|
| Photos are sent as **AVIF** (a newer format) when the browser knows it | 35–40% fewer KB, same look |
| Resized photos are kept for 31 days instead of 4 hours | Fewer visitors wait for a fresh one |
| One font weight we never used is gone | 2 fewer files on every page |

Scores on the practice store (Lighthouse, simulated phone, middle of 3 runs):

| Page | Before | After |
|---|---|---|
| Home, Arabic | 93 | 96 |
| Home, English | 97 | 94 |
| Product | 90 | 94 |
| Category | 93 | 96 |

The English home page "lost" 3 points although it became lighter. That is noise: the score depends on how busy the computer is. **Never trust a single measurement**, and look at the KB too, because they don't wobble.

On the live site (12 December 2026, same method): home 90 in Arabic and 89 in English, product 93, category 94. Accessibility and best practices: 100 on all four. We aimed for 90+, so the English home page just misses it.

The SEO score is low **on purpose**: we tell Google to stay away until launch (`SITE_INDEXABLE`).

---

## 5. Who runs the tests?

**CI** (continuous integration) means a computer runs the tests on every change, not a person who might forget. Ours is **GitHub Actions**: the recipe is in `.github/workflows/tests.yml`. It starts with an empty computer and has no real keys.

**Holding back a bad update:** Vercel can wait for that result before it updates the live store. If a test fails, customers keep the last good version.

- Where: Vercel → home-care → Settings → Build and Deployment → **Deployment Checks** → "All tests". It is included in the free plan.
- Vercel finds the check **by its name**. If someone renames the job "All tests" in the recipe, the setting must be changed too.
- In an emergency you can skip the wait: open the deployment in Vercel and choose **Force Promote**. Use it only when waiting is worse than the risk.

---

## 6. Commands

| Command | What it does |
|---|---|
| `npm run test:rules` | The fast tests |
| `npm run test:site` | The browser tests |
| `npm run practice` | Opens the practice store on http://localhost:3100, to click around without touching real orders |

---

## 7. Known limits (honest list)

- **The tests only know what we told them.** They can't say whether the shop is pretty or confusing. Friends and family can.
- **Paymob, email and Telegram are fakes here.** If one of them changes how it works, these tests won't notice.
- **The bot check** only works on Vercel, so the browser tests run without it.
- **Design changes will sometimes break a test.** That isn't always a bug: then we update the test.
- **Saved pages:** if a product changes twice within about a second while someone opens its page, that page can show the older version for up to an hour. Nothing wrong can be sold, because checkout asks the database again.
