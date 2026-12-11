# Phase 7 (part 1): the admin dashboard

The shop's back office: a private area where the owner and staff process orders and look after products.
Address: `/ar/admin` or `/en/admin`.

## What we built

| Screen | Who | What it does |
|---|---|---|
| **Sign in** | everyone | Email + password, then a 6-digit code from a phone app |
| **Set up 2FA** | everyone, once | Scan a QR code, save backup codes |
| **Orders** | owner + staff | 20 per page, filter by status, search by order number / phone / name |
| **Order detail** | owner + staff | Customer (call / WhatsApp), address, items, history, next-step buttons |
| **Products** | owner edits, staff sees | Price, stock, show/hide in the shop |
| **Staff** | owner | Add staff, remove or restore their access |
| **Activity log** | owner | Every change: who, what, when, before → after |

## 1. Authentication vs authorisation

- **Authentication** = *who are you?* (password + 2FA code).
- **Authorisation** = *what may you do?* (your role's permissions).

They're different questions, and we check both on **every** request.

## 2. Logins: why we used a library (Better Auth)

Login security is where home-made code fails most often. Better Auth gives us, already tested:
- **Password hashing (scrypt).** The database stores a scrambled "fingerprint" of the password, never the password itself. A stolen database doesn't reveal passwords.
- **Sessions.** After signing in, the browser gets a random token in an **httpOnly cookie**: page JavaScript can't read it, so a malicious script can't steal it.
- **No public sign-up.** `disableSignUp: true`. The owner creates staff accounts; the first owner is created with `npm.cmd run admin:create-owner` in your own terminal.

## 3. Two-factor authentication (2FA / TOTP)

The password is "something you know"; the phone is "something you have". A thief needs **both**.
At setup, the server makes a secret and shows it as a QR code. Your authenticator app and the server both
combine that secret with the current time to make the same 6-digit code every 30 seconds.
**Backup codes** (each usable once) save you if the phone is lost.

The dashboard **refuses to open** until 2FA is on.

## 4. Roles and permissions (role-based access control)

`src/lib/permissions.ts` lists every action and which role may do it:

| | Owner | Staff |
|---|---|---|
| View / update / cancel orders | ✅ | ✅ |
| View products | ✅ | ✅ |
| Change price, stock, visibility | ✅ | ❌ |
| Manage staff accounts | ✅ | ❌ |
| Activity log | ✅ | ❌ |

**Hiding a button is not security.** Staff don't see the "Save" button, but the real protection is on the server:
every admin page calls `requireAdmin()` and every action calls `requireAdminAction()` (`src/lib/admin.ts`, the
"Data Access Layer"). Server Actions are public addresses underneath, so each one must check for itself.

## 5. Rate limiting

Guessing passwords is blocked: **5 sign-in tries per minute** per address, then the server answers "429 Too
Many Requests". The counter is stored **in the database**, not in memory, because Vercel runs many short-lived
copies of our server that don't share memory. The 2FA step also locks after repeated wrong codes.

## 6. The order workflow (a "state machine")

```
NEW ──► CONFIRMED ──► SHIPPED ──► DELIVERED ──► (cash collected)
 │          │            │            │
 └──────────┴─► CANCELLED └─► RETURNED ◄┘
```

- Only the arrows above are allowed (`src/lib/order-rules.ts`); the server rejects anything else.
- An online order can't be confirmed until Paymob says it's paid.
- **Cancel / return need a reason** and put the items **back in stock**, in one transaction.
- Every step is saved in the order's history **with the admin's name**.

## 7. Two people at once (concurrency)

Two real problems, solved with **optimistic concurrency** ("only change it if it's still what I saw"):

1. **Two admins click at the same moment.** One confirms, the other cancels. The update says *"only if the
   status is still NEW"*. The second click finds nothing to change and gets "someone changed this order".
2. **The lost update.** You open Products (stock 20), a customer buys 2 (stock 18), you press Save with 20.
   Without protection the sale is silently undone and we oversell. Our save says *"only if stock is still 20"*,
   so nothing is saved and you see the fresh 18.

## 8. Performance (from your question about indexes, N+1 and pagination)

- **Pagination:** orders and the activity log load one page at a time, never everything.
- **Indexes:** each list uses one: order number, `[status, createdAt]`, `[customerPhone]`, audit `[createdAt]`,
  and the new `[paymentMethod, paymentStatus, createdAt]` for expiring unpaid online orders.
- **No N+1, no over-fetching:** the list selects only the columns it shows and counts items with `_count`.
- **Skeletons:** every admin page shows grey placeholders while its data streams in.

## 9. Audit log

`AuditLog` records every admin change: who, what, on what, before → after. There's no edit or delete button.
It answers "who changed this price?" months later. Accounts are never deleted, only "removed", so names in the
log always make sense.

## Try it yourself

1. In the VS Code terminal: `npm.cmd run admin:create-owner`. Type your name, email and a password (10+ characters).
2. Open http://localhost:3000/ar/admin, sign in, and scan the QR code with Google or Microsoft Authenticator.
3. Place a cash-on-delivery order in the shop, then take it through Confirm → Shipped → Delivered → Cash collected.
4. Place another and cancel it with a reason. Check the product's stock went back up.
5. Add a staff account, sign in as them in a private window, and see what they can't do.

## What you learned

- Authentication vs authorisation, and why every server action checks again
- Password hashing, httpOnly session cookies, 2FA, backup codes, rate limiting
- Role-based access control
- State machines for business workflows
- Optimistic concurrency: the "two people at once" problems
- Pagination, indexes and audit logs for data that grows forever
