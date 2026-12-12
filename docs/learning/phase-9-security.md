# Phase 9: Security hardening

**Goal:** stop assuming the store is safe, and prove it by attacking it ourselves.

## 1. How attackers think

Most attacks aren't a genius targeting you. They are **scripts** trying the same tricks on millions of sites. An attacker asks three questions:

1. **What can I send?** Every form, address and header is an input, and they don't have to use your page to send it.
2. **What does the server believe without checking?** A price, a role, a "payment succeeded" message…
3. **What can I repeat 10,000 times?** Passwords, discount codes, fake orders.

Our defence is **layers** ("defence in depth"): if one fails, the next one still stands.

---

## 2. What we found and fixed

| # | Gap | Fix | Where |
|---|---|---|---|
| 1 | Anyone could place endless cash orders | 5 orders/hour per phone, 20/hour per internet address, plus an invisible bot check | `lib/limits.ts`, `lib/bot-check.ts` |
| 2 | Discount codes could be guessed forever | 15 wrong codes per 10 minutes | `checkout/actions.ts` |
| 3 | No browser protection headers | CSP and four more headers | `next.config.ts` |
| 4 | The login library had its own admin addresses, which skip our 2FA rule and activity log | Only the addresses we use are open; the rest answer 404 | `api/auth/[...all]/route.ts` |
| 5 | The paid amount wasn't compared with the order total | Wrong amount or currency → not marked paid, and noted on the order | `lib/orders.ts` |
| 6 | 7 package warnings | Two inner packages moved to their fixed versions | `package.json` → `overrides` |

### Rate limits
- The counter lives in the **database**, because Vercel runs many copies of our server that don't share memory.
- Counting and reading are **one** command (`INSERT … ON CONFLICT … RETURNING`). If they were two steps, 50 requests at the same instant would all read "0 so far" and all get through. This is called a **race condition**.
- Limits per internet address are loose, because Egyptian mobile networks put many customers behind one shared address.
- We store an **HMAC** (a scrambled fingerprint) instead of the phone or address. If the table leaks, it reveals nobody.

### Bot check (Vercel BotID, free Basic level)
The customer's browser quietly solves a puzzle and Vercel checks the answer. No "click all the traffic lights".

- **Lesson from testing:** when BotID's script couldn't load, the order button froze forever. An ad blocker could have caused the same for a real customer. Now the request is sent without the answer, and the customer gets a clear message. *Always test what happens when a security tool itself breaks.*
- If Vercel's checking service is down, orders still go through, and the limits keep protecting us ("fail open"). If an order arrives with **no answer**, it is refused ("fail closed"), or bots would simply skip the puzzle.

### Security headers
Short instructions we send with every page, which the browser enforces:

| Header | In plain words |
|---|---|
| `Content-Security-Policy` | Only load scripts, images and data from this list of places |
| `frame-ancestors` / `X-Frame-Options` | Nobody may show our site inside theirs. Stops **clickjacking**: an invisible copy of our page under a "You won!" button |
| `X-Content-Type-Options` | Don't guess file types, so a "photo" can't run as a script |
| `Referrer-Policy` | Don't tell other sites which page the visitor came from |
| `Permissions-Policy` | This site never needs the camera, microphone or location |

**The trade-off we chose:** our CSP allows scripts written *inside* the page (`'unsafe-inline'`), because Next.js puts small ones in its pre-built pages. The strictest version would force every page to be rebuilt for every visitor. React's automatic escaping stays our main protection against injected scripts.

### Why not `npm audit fix --force`?
It offered to "fix" the warnings by going **back** to old versions of Prisma and Blob. Read what a tool wants to do before you let it. `overrides` replaces only the faulty inner package.

---

### Hidden keys and package alerts

- **Vercel has two kinds of settings.** A **Config** value can be read again later; a **Secret** can only be replaced. Keys and passwords should always be Secret, so someone who gets into the Vercel account still can't copy them.
- **Dependabot** (GitHub) compares the packages we use with a public list of known holes and warns us. It only warns: we still choose when to update.

### An honest sign-in message

After the password you have 10 minutes to type the 6-digit code. When that time ran out, the page used to say "wrong code", which sends people looking for the wrong problem. Now it says the sign-in ran out of time and goes back to the password step.

## 3. Attacks we tried, and the results

| Attack | Result |
|---|---|
| 50 orders at the same instant with one phone | 5 allowed, 45 refused |
| 17 wrong discount codes in a row | Blocked from the 16th |
| A correctly signed payment of 1 EGP for a 955 EGP order | Stays unpaid, noted once on the order |
| Changing the amount after Paymob signed it | 400, rejected |
| Forged "payment succeeded" message (live site) | 401, rejected |
| 8 wrong passwords in a row | Blocked from the 6th |
| Library admin addresses, as a stranger **and** as a signed-in owner | 404 |
| Creating an account (live site) | Refused |
| Request sent from another website (CSRF) | 403 |
| Loading a script from another site, or sending data out | Blocked by the browser |
| Showing our site inside a frame | Blocked by the browser |
| `<script>` and SQL commands in the search box | Treated as plain text |
| Opening admin pages without login (live site) | Redirect, no data in the page |
| Keys in the Git history | None found |

## 4. Known limits (honest list)

- **A patient attacker** with many real phone numbers and real browsers can still place fake orders. The human step, the confirmation phone call, is the last layer.
- **Login limits are per internet address.** We don't lock the *account*, because then anyone could lock the owner out on purpose. 2FA covers the gap.
- **Order pages open for anyone with the link.** The id is long and random, the phone is masked and the street isn't shown.
- **Backups and a tested restore** are in Phase 11. The **privacy policy** must be written before a real launch.

## 5. Words to remember

**Rate limit** · **Race condition** · **CSP** · **Clickjacking** · **CSRF** · **XSS** · **HMAC** · **Allowlist** (name what's allowed, refuse everything else) · **Fail open / fail closed** · **Defence in depth**
