# HomeCare — Site map & customer journeys (Phase 2)

## 1. Site map

Every page exists twice: Arabic at `/ar/...` (default) and English at `/en/...`.

```
/ar                                  Home
├── /ar/c/[category]                 Category  (e.g. /ar/c/mother-baby)
├── /ar/p/[product]                  Product   (e.g. /ar/p/baby-nasal-aspirator)
├── /ar/search?q=...                 Search results
├── /ar/cart                         Cart
├── /ar/checkout                     Checkout (one page)
├── /ar/order/[number]               Order confirmed + order status
├── /ar/track                        Track an order (order number + phone)
└── Info pages
    ├── /ar/about                    About us
    ├── /ar/contact                  Contact + WhatsApp
    ├── /ar/faq                      FAQ
    ├── /ar/delivery                 Delivery areas, fees and times
    ├── /ar/returns                  Returns & refunds
    ├── /ar/privacy                  Privacy policy
    ├── /ar/terms                    Terms of use
    └── /ar/disclaimer               Medical disclaimer

/admin                               (separate, English only, login required)
├── /admin/login
├── /admin                           Dashboard: today's orders, low stock
├── /admin/orders  /admin/orders/[id]
└── /admin/products  /admin/products/[id]
```

**Why short addresses like `/p/` and `/c/`?** They're easy to share on WhatsApp, and Google treats them the same as long ones.

## 2. Every page has

- **Header:** logo · search · language switch (ع / EN) · cart with item count
- **Demo banner:** "Demo store, not taking real orders"
- **Footer:** categories · info pages · contact · payment icons (COD, Visa, Mastercard, Meeza, wallets)
- **Floating WhatsApp button** (bottom corner; moves to the left in Arabic, right in English)

## 3. Customer journeys

### Journey A: Mariam buys a nasal aspirator (the main one)

| Step | Mariam's thought | What the site does |
|---|---|---|
| 1. Sees an Instagram ad → taps the link | "Is this a real store?" | Opens the **product page** directly, in Arabic, loads fast on mobile data. Demo banner + trust strip visible |
| 2. Reads the product page | "Is it safe for a 2-month-old? Which one should I buy?" | Clear photos, "who it's for", features, a "compare with the premium version" link, price incl. VAT, "Cash on delivery available" |
| 3. Taps **Add to cart** | — | Small confirmation slides in: "Added ✓ · Continue shopping / Checkout" |
| 4. **Checkout** | "I don't want to make an account" | One page: name, phone, governorate (dropdown), area, address, notes. Delivery fee appears as soon as she picks a governorate. COD pre-selected |
| 5. Taps **Confirm order** | "Did it work?" | **Order confirmed** page: big ✓, order number `HC-2026-000123`, what happens next ("We'll call you to confirm"), WhatsApp button |
| 6. Next day | "Where's my order?" | `/track`: order number + phone → status timeline |

**Goal:** from ad to confirmed order in **under 2 minutes** with **no account**.

### Journey B: Ahmed buys a pill organiser for his mother

Home → **Medication Care** category → product page → asks a question on **WhatsApp** (pre-filled message: "Hi, about the Push-Button Pill Organizer…") → back to the site → checkout with **his mother's address** in the address field and his phone → pays **online** (card) → confirmation email.

**What it teaches us:** the WhatsApp message must include the product name and link; the address fields must not assume "the buyer = the receiver" (add a "recipient name & phone, if different" option, which is cheap to add).

### Journey C: Nour buys a period heating belt

Search "حزام" → results → product → checkout → pays with a **mobile wallet** through Paymob.

**What it teaches us:** search must handle Arabic well (حزام / الحزام); the order email and packing slip should use the **neutral English name only** for privacy.

### Journey D: the store owner (admin) handles a COD order

Login (with 2FA) → **Dashboard** shows "3 new orders" → opens order → calls the customer → **Confirmed** → prints packing slip → hands to courier → **Shipped** → courier delivers → **Delivered** → cash arrives → **Cash collected**.

## 4. Design principles (from the personas)

1. **Mobile first:** design for a 360 px-wide Android screen, then enlarge for desktop
2. **Arabic first:** design in RTL, then check that English (LTR) mirrors correctly
3. **One-thumb use:** main buttons at least 48 px tall and reachable at the bottom of the screen
4. **Trust on every screen:** COD, delivery time, returns and WhatsApp always visible
5. **Calm and clean:** soft colours, lots of white space, big readable text (min 16 px), because it's a health store, not a flash sale
6. **Fast:** few images above the fold, compressed photos, no heavy animations
