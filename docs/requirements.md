# HomeCare — Requirements (Phase 1)

> What we're building, who it's for, and what goes into the first version.
> Written 2026-12-09. Change it whenever we learn something new; it's a living document.

## 1. The store in one sentence

A focused, trustworthy Arabic/English online store for **home-care and baby-care devices** in Egypt, where customers can understand a product quickly and pay **cash on delivery** or online.

## 2. Who our customers are (personas)

| Persona | Who | Buys | How they shop | What they need from us |
|---|---|---|---|---|
| **Mariam, new mother** | 28, Cairo, first baby | Nasal aspirator, breast pump, baby nail file | On her phone, often at night with a baby in her arms, usually after seeing an Instagram/TikTok ad | One-hand mobile use, clear "is this safe for my baby?" info, COD, fast delivery |
| **Ahmed, caring son** | 40, Alexandria, buying for his parents | Pill organiser, neck massager | Phone or laptop, compares prices on noon/Amazon first | Trust (real photos, clear returns), WhatsApp to ask questions, delivery to *another* address |
| **Nour, young professional** | 24, Giza | Period heating belt, water flosser | Phone, quick decision, wants privacy | Discreet packaging note, wallet/card payment, simple checkout |

**Design rule from these personas:** mobile first, Arabic first, minimal typing at checkout, WhatsApp always one tap away.

## 3. What we learned from competitors

| Type | Examples | Strengths | Weaknesses (our opportunity) |
|---|---|---|---|
| Big marketplaces | noon, Amazon.eg, Jumia | Huge range, free shipping offers, COD, trusted checkout | Cluttered; same generic device listed many times with messy titles and low ratings; hard to know which one to trust |
| Pharmacy chains | El Ezaby, Bloom Pharmacy | High trust, pharmacist credibility, delivery network | Focused on medicines; devices are an afterthought with thin product info |
| Instagram/Facebook shops | Many small sellers of exactly our kind of gadgets | Great short videos, COD, WhatsApp ordering | Little trust, no clear returns or warranty, orders handled manually in DMs |

**Price check:** generic electric nasal aspirators are listed on Egyptian marketplaces from roughly 280 to 1,400+ EGP, so our 495 and 695 EGP are in the normal range. *Prices vary daily; re-check before any real launch.*

**Our angle:**
1. **Curated:** a few products we explain properly, instead of 50 copies of the same device
2. **Honest, clear Arabic:** exact specs, "how to use" and "who is it for", no exaggerated health claims
3. **COD + WhatsApp**, like the Instagram shops, but with a real store's trust: clear returns, warranty, order tracking

## 4. Payments in Egypt (why our checkout looks the way it does)

- **Cash on delivery is still the biggest payment method**, though estimates range widely (roughly 35–65% of orders depending on the source and how it's measured).
- **Mobile wallets and InstaPay are growing fast** (InstaPay passed 16 million users in 2025, per Central Bank figures quoted by Credence Research).
- InstaPay usually can't be plugged directly into a website checkout. Wallets and cards can, through a gateway like **Paymob**.

**Decision:** checkout offers **① Cash on Delivery** (default) and **② Pay online** (card / wallet through Paymob). InstaPay is "later".

## 5. Feature list

### ✅ Must-have for version 1 (MVP)

**Storefront**
- [ ] Arabic (default) + English, with RTL layout and a language switch
- [ ] Home page: hero, categories, featured products, trust strip (COD · delivery · returns · WhatsApp)
- [ ] Category pages with sorting (price, newest)
- [ ] Search (Arabic + English)
- [ ] Product page: photos, price, short summary, features, specs, "how to use", "in the box", stock status, add to cart
- [ ] Floating WhatsApp button (pre-filled message with the product name)
- [ ] Mobile-first design; works well on cheap Android phones and slow connections

**Cart & checkout**
- [ ] Cart (kept even after closing the browser)
- [ ] **Guest checkout**: name, phone, governorate, city/area, address, notes
- [ ] Delivery fee calculated by governorate
- [ ] Payment: Cash on Delivery + Paymob (test mode)
- [ ] Order confirmation page + order number
- [ ] Prices and totals always recalculated on the server

**After the order**
- [ ] Confirmation email (if they give one) + order status page (by order number + phone)
- [ ] Stock decreases automatically; can't sell what's out of stock

**Admin**
- [ ] Secure admin login (with 2FA)
- [ ] Products: add/edit, Arabic + English text, photos, price, stock, show/hide
- [ ] Orders: list, filter by status, change status, print packing slip
- [ ] COD flow: New → Confirmed (by phone) → Shipped → Delivered → Cash collected (or Cancelled / Returned)

**Trust & legal pages**
- [ ] About, Contact, FAQ, Delivery info, Returns & refunds, Privacy policy, Terms, Medical disclaimer
- [ ] "Demo store, not taking real orders" banner (this is a learning project)

**Behind the scenes**
- [ ] Security checklist from the roadmap (section 4)
- [ ] SEO basics: page titles, descriptions, sitemap, product data for Google
- [ ] Basic, privacy-friendly analytics
- [ ] Error monitoring and database backups

### 🕐 Later (version 2+)
- Customer accounts (order history, saved addresses). Guests can buy without them in v1
- Discount codes and "free delivery over X"
- Product reviews and ratings
- Phone number verification (OTP) for COD orders
- SMS/WhatsApp order notifications
- Courier integration (Bosta API) with automatic tracking numbers
- InstaPay / installments (valU)
- Product videos, bundles ("new mother kit"), wishlist
- Sales reports dashboard

> **Why split it?** This is the **MVP** (Minimum Viable Product) idea: build the smallest version that works end to end, then improve it. A finished simple store teaches more than a half-finished complicated one.
> **Note:** this moves customer accounts (roadmap Phase 5) to "later". We'll do Phase 5 *after* launch-readiness if time allows, which saves ~10 hours.

## 6. Business rules (starting values, easy to change later)

| Rule | Starting value | Notes |
|---|---|---|
| Currency | EGP, prices **include** 14% VAT | Shown as "995 ج.م" / "EGP 995" |
| Delivery: Cairo & Giza | 60 EGP | Placeholder: based on typical courier rates, to adjust |
| Delivery: Alexandria & Delta | 75 EGP | Placeholder |
| Delivery: Canal, Upper Egypt, others | 90 EGP | Placeholder |
| Delivery time | 2–4 working days (Cairo/Giza), 3–6 elsewhere | Placeholder |
| Max quantity per item per order | 5 | Limits fake bulk COD orders |
| Returns | 14 days for unopened products; hygiene items (breast pump, nasal aspirator, water flosser) can't be returned once opened unless faulty | Based on Egypt's 14-day consumer return right. **Would need a lawyer's check for a real store** |
| Warranty | Manufacturer's warranty if any; otherwise 7-day "dead on arrival" replacement | Placeholder |
| Order number format | `HC-2026-000123` | Easy to read over the phone |

## 7. Regulations (for a real store, not needed for this learning project)

These are home-health devices sold to consumers, not hospital equipment, and none need a prescription. **If this ever became a real business**, these would need checking:
- **Egyptian Drug Authority (EDA):** most medical devices sold in Egypt must be registered, usually by the importer, and EDA guidelines say medical devices may not be **advertised** without EDA's written approval. Items like breast pumps and nasal aspirators probably count as medical devices; massagers, flossers and pill boxes probably don't. Confirm with EDA or the supplier.
- **Consumer Protection Law** (returns, clear prices) and **Personal Data Protection Law 151/2020** (privacy policy, data handling).
- A registered company + tax card to take real online payments through Paymob.

For our learning store, we simply show the "demo store" banner and avoid medical claims.

## 8. Product data to confirm

See `reviewNotes` in [`products/catalog.json`](../products/catalog.json). Summary:

| # | Question |
|---|---|
| p2 | Exact number of suction levels (3, 4 or 5?) |
| p2 vs p4 | What makes p4 better (worth +200 EGP)? Battery, tips, display, brand? |
| p4 | Suction levels; USB or USB-C? A photo of the device itself (not just the box) |
| p5 | Is the brand really "desBAE"? Are the heat levels exactly 50/55/60°C? |
| p6 | Exact tank size (230 or 250 ml?) |
| p7 | ⚠️ The photo shows an adult nail kit: is that what you sell, or is there a baby version with an LED? |
| p8 | ⚠️ Round with 4 compartments or rectangular with 3? Remove the "RG" logo photo |
| all | "In the box" contents and any warranty |

None of these block Phase 2 and 3: we use the current data and update it later.
