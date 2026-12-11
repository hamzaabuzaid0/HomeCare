# Phase 8: Emails & notifications

**Goal:** when something happens to an order, the right person hears about it, and no message is ever lost.

| Who | How | When |
|---|---|---|
| Customer | Email (Resend), in their language | order placed, payment received, shipped, delivered, cancelled (with the reason) |
| Customer | WhatsApp, sent by a person (one click) | any time, from the order page |
| Owner | Telegram bot alert | every new order (cash orders at once, card orders once paid) |
| Staff | Owner sets a new password | when they forget it |

---

## 1. The big idea: the outbox

The naive way is to place the order, then call the email service, and hope.

What goes wrong with that:
- The email service is slow or down, so the customer waits, or the order page crashes.
- The server stops halfway through, so nobody knows whether the email went out.
- The webhook arrives twice (Paymob retries), so the customer gets two "payment received" emails.

**The outbox pattern** fixes all three:
1. **Write the message into our own database first** (`Message` table, status `QUEUED`). This is fast and can't "half happen".
2. **Send it in the background** with `after()`. The customer's page has already answered, so a slow email never slows checkout.
3. **Record the result:** `SENT`, or `FAILED` plus the error. Failed messages appear on the admin **Messages** page with a **Retry** button.

> 💡 Banks, Amazon and Uber all use this pattern. "Save first, deliver later" means you can always answer the question "did we tell the customer?".

### No duplicates: the dedupe key
Every message gets a key like `orderId:paid:EMAIL`, and that column is **unique** in the database. If Paymob sends the same "paid" webhook three times, the second and third inserts are simply skipped (`skipDuplicates`). One payment means one email, guaranteed by the database rather than by careful code.

### No double-sending: "claim" before sending
`deliver()` first runs `UPDATE … SET attempts = attempts + 1 WHERE id = ? AND status IN (QUEUED, FAILED)`. If two retries happen at once, only one of them gets "1 row changed"; the other sees 0 and stops. This is the same **optimistic** trick we used for discount codes in Phase 7.

---

## 2. Email (Resend)

- **Why an email service and not our own server?** Sending email yourself means your messages land in spam. Services like Resend have the reputation, the SPF/DKIM signatures and the bounce handling.
- **The key lives only in `.env.local` and on Vercel**, never in Git. It has *Sending access* only: if it leaks, it can send email but can't read or delete anything (**least privilege**).
- **Test mode:** until we own a domain and verify it in Resend, Resend only delivers to our own address. `delivered@resend.dev` is Resend's official "pretend customer" for tests.
- **HTML email is old-school HTML:** tables and inline styles, because email apps (Gmail, Outlook) ignore modern CSS. `dir="rtl"` makes Arabic emails read right-to-left.
- **Escaping:** the customer's name goes into the HTML through `esc()`. Otherwise a "name" like `<img src=x onerror=…>` would become code. Never trust user text inside HTML.
- **Privacy:** the email shows the phone number masked (`010*****003`), because emails get forwarded.

## 3. Telegram alerts for the owner

- A **bot** is a Telegram account controlled by code. @BotFather creates it and gives a **token**, which is like a password for the bot.
- Bots can't message you first; you must press **Start**. That's how we learned your **chat id** (the "address" of your chat).
- One HTTPS request, `POST /bot<token>/sendMessage`, and it's free with no limits for our size.
- Our error messages never contain the token, so it can't leak into the Messages page.

## 4. WhatsApp: click-to-send

The official WhatsApp Business API needs a verified business, approved templates, and costs money per message. For now we use **click-to-send**:
1. Staff click **"Send on WhatsApp: Shipped"** on the order.
2. **The server** writes the message (so nobody types a wrong price) and logs it with who sent it.
3. The browser opens `https://wa.me/20XXXXXXXXXX?text=…` with everything filled in, and the person presses send.

> 🔁 Later (Phase 11+), the same button could call the WhatsApp Cloud API instead. Nothing else changes, because the message is already built and logged on the server.

**Pop-up trick:** browsers block windows opened *after* waiting for the server. So we open an empty tab **immediately on the click**, then fill in the address when the server answers.

## 5. Staff password reset by the owner

Why not a "forgot password" email link?
- Reset links in an inbox are the **#1 phishing trick** ("Your password expires, click here").
- Staff are few and known personally. The owner sets a temporary password and hands it over in person.

What happens:
- `setUserPassword` saves the new password, then `revokeUserSessions` signs that person out on **every device**, in case the old password was stolen.
- The audit log records *who* reset *whose* password, but **never the password itself**.
- The owner can't reset another owner, or themselves, through this form.

## 6. The email preview is safe: `sandbox`

The Messages page shows each email in an `<iframe sandbox="" srcDoc=…>`. `sandbox=""` means that HTML can't run scripts, can't submit forms, and can't touch our admin page. That matters if an email ever contained something nasty, for example a customer name that slipped past escaping.

---

## What we tested
- Cash order with email `delivered@resend.dev` → email **Sent**. Without Telegram set up, the alert was **Not sent** with the reason shown.
- Telegram connected → the bot posted the new-order alert with the items and an admin link.
- Order confirmed, then shipped → the "shipped" email was sent automatically; the WhatsApp button switched to "Shipped".
- WhatsApp message built in Arabic and logged as sent by the test owner.
- A failed message → **Retry** → sent; the "Only problems" list became empty.
- Owner set a staff password → the audit entry has no password; the new password works.
- All test orders, messages and accounts deleted; stock put back.

## Words to remember
**Transactional email** (triggered by an action, not marketing) · **outbox pattern** · **idempotency / dedupe key** · **background work (`after`)** · **retry** · **least privilege** (Sending-only key) · **HTML escaping** · **iframe sandbox** · **session revocation**
