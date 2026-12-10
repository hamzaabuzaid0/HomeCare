# Phase 6: Cart, checkout and orders

## 1. The journey of an order

```
Product page ──"Add to cart"──► cart saved in YOUR browser (localStorage)
     │                          only { slug, quantity }, never prices
     ▼
Cart page ──► Checkout form ──"Place order"──► SERVER ACTION placeOrder()
                                                  │ 1. check every field again (zod)
                                                  │ 2. ONE database transaction:
                                                  │      • real prices from the database
                                                  │      • lower stock ONLY IF enough is left
                                                  │      • save order + items + "NEW" event
                                                  │ 3. refresh cached pages (new stock)
                                                  ▼
                              Cash on delivery ──► confirmation page HC-2026-000001
                              Card / wallet ─────► Paymob's secure page ──► back to us
```

## 2. Why the browser is never trusted

Anyone can open the browser's developer tools and change the page, including prices. So:
- The cart stores **only which products and how many**.
- The server **looks up the real price** and recalculates subtotal, delivery and total itself.
- The server **checks every field again**, even though the form already checked it. The form's checks are only there to be friendly.

## 3. No overselling: the most important line

```ts
tx.product.updateMany({
  where: { id: product.id, stock: { gte: quantity } }, // only if at least `quantity` left
  data: { stock: { decrement: quantity } },
});
```
The database does "check and lower" as **one single step**. If two people buy the last belt in the same millisecond, only one gets `count: 1`. The other gets `count: 0` and sees "sorry, sold out".

All of it runs inside a **transaction**: if anything fails halfway (for example, the 2nd product is out of stock), the database **undoes everything**, including the stock already lowered for the 1st product.

## 4. Server Actions

`placeOrder` lives in a `"use server"` file. The form calls it like a normal function, but Next.js actually sends a secure request to the server and runs it there. It's a short way to write "form → server → answer".

## 5. Online payments with Paymob (test mode)

1. We save the order (stock held) and ask Paymob for a **payment intention** using our **secret key** (server only).
2. The customer pays on **Paymob's own page**. We never see or store card numbers, which is far safer and legally simpler.
3. Paymob sends the result back **signed with HMAC**: a fingerprint made with a secret only Paymob and we know. We recalculate it, and if it doesn't match, we reject it. Without this, anyone could visit `/api/paymob/return?success=true` and get free products.
4. Paid → `PAID`. Failed → order `CANCELLED` and **stock is put back**.

There are two ways the result arrives:
- **Redirect** (the customer's browser comes back to us): works on your laptop.
- **Webhook** (Paymob's server calls ours directly): more reliable, but needs a public address, so it works after launch (Phase 11).

Both use the same code, written so that receiving the result twice does no harm. This is called **idempotent**.

**What we learned by testing:** when a card is **declined**, Paymob keeps the customer on its own page so they can try again, and reports the decline **only through the webhook**. A laptop can't receive that, and a customer who simply closes the tab sends nothing at all. So we added an **expiry rule**: an online order still unpaid after **75 minutes** (Paymob's page expires at 60) is cancelled and its stock goes back. If money ever arrives for an order that was already cancelled, it isn't ignored. The order gets a "PAID AFTER CANCELLATION, refund needed" note for the admin.

Tested in test mode: paid order → `PAID` and stock down ✅; abandoned/declined order → `CANCELLED` and stock back ✅.

## 6. Small details that matter

- Phone numbers are accepted with Arabic digits (`٠١٠…`), spaces or `+20`, and saved in one standard form.
- Errors keep what the customer typed (we use `onSubmit`, because React resets forms after `<form action>`).
- The order page address is a long random id, so nobody can guess other customers' orders. The phone number is also partly hidden.
- An order **copies** product names and prices (snapshot), so changing a price later never changes old orders.

## Commands

| Command | What it does |
|---|---|
| `npm.cmd run db:reset-demo` | Deletes all test orders and puts every product's stock back to 20. Restart the dev server afterwards. |
| `npm.cmd run db:studio` | See your orders in the **Order**, **OrderItem** and **OrderEvent** tables |

## ✅ What you learned in Phase 6
- Client state (cart) vs. server truth (prices, stock)
- Server Actions and server-side validation
- Database transactions and race conditions (overselling)
- How online payments work: payment pages, secret vs. public keys, HMAC signatures, webhooks
- Idempotency (safe to receive the same message twice)
