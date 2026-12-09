# Phase 1 — Discovery: deciding *what* to build before building it

## 1. Why this phase exists

Most failed websites aren't failed because of bad code. They fail because they built the wrong thing: features nobody uses, a checkout customers don't trust, or a payment method nobody in that country uses.
One hour of planning saves ten hours of rebuilding. Professionals call this phase **discovery** or **requirements gathering**.

## 2. The tools we used

| Tool | What it is | Our example |
|---|---|---|
| **Persona** | A made-up but realistic customer, so we design for a person, not "users" | Mariam, a new mother shopping one-handed at night |
| **Competitor analysis** | What similar sites do well and badly | Marketplaces are cluttered; Instagram shops lack trust |
| **Positioning** | Why someone would buy from *us* | Curated + honest Arabic info + COD + WhatsApp |
| **MVP** | Minimum Viable Product: the smallest version that works end to end | Guest checkout now, customer accounts later |
| **Business rules** | The exact numbers and policies the code will follow | Delivery 60 EGP in Cairo, max 5 per item, 14-day returns |

## 3. How requirements turn into code

Every line in `requirements.md` becomes something concrete later:

| Requirement | Becomes… | Phase |
|---|---|---|
| "Delivery fee by governorate" | A `governorates` table in the database + a price lookup at checkout | 3 & 6 |
| "Prices recalculated on the server" | Checkout code that ignores any price sent by the browser | 6 |
| "COD: New → Confirmed → Shipped…" | An order `status` field and buttons in the admin | 3 & 7 |
| "Arabic default, RTL" | `/ar` and `/en` page addresses and `dir="rtl"` on the page | 4 |
| "Max 5 per item" | A validation rule that rejects bigger quantities | 6 |

That's why we decide these things **now**: changing a database design later is much harder than changing a sentence today.

## 4. Things specific to Egypt we learned

- **Cash on delivery is king** → it's our default payment, and the admin needs a "confirm by phone" step to filter fake orders.
- **Mobile wallets and InstaPay are growing fast** → online payment matters too, but InstaPay usually can't plug into a checkout directly.
- **Address format** → governorate + city/area + free-text details. Egyptian addresses often rely on landmarks, so a "notes" field is important.
- **Medical devices are regulated by the EDA** → a real store would need registration and advertising approval for some products. We avoid medical claims and label the site as a demo.

## 5. Scope creep (the silent project killer)

"Let's just add reviews… and a loyalty program… and an app…": every small addition delays the launch. The **"Later" list** is where good ideas go to wait without blocking us. Moving customer accounts there saved about 10 hours.

## ✅ What you learned in Phase 1
- Why discovery comes before design and code
- Personas, competitor analysis, positioning, MVP
- How business rules turn into database fields and code
- Egyptian e-commerce realities: COD, wallets, addresses, EDA
- How to protect a project from scope creep
