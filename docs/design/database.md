# HomeCare — Database design (Phase 3)

## The tables and how they connect

```
 Category 1───* Product 1───* ProductImage
                   │
                   │ (snapshot copied at order time)
                   ▼
 Governorate 1───* Order 1───* OrderItem
                     │
                     └───* OrderEvent   (status history → tracking timeline)
```

`1───*` means "one to many": one category has many products; one order has many items.

## Tables

### `Category`
| Column | Type | Example | Why |
|---|---|---|---|
| id | text (cuid) | `clx…` | Unique internal ID |
| slug | text, unique | `mother-baby` | Used in the address `/ar/c/mother-baby` |
| nameAr / nameEn | text | الأم والطفل / Mother & Baby | Both languages |
| sortOrder | number | 1 | Order on the home page |

### `Product`
| Column | Type | Example | Why |
|---|---|---|---|
| id | text (cuid) | | |
| slug | text, unique | `baby-nasal-aspirator` | Address `/ar/p/baby-nasal-aspirator` |
| categoryId | → Category | | Which category it's in |
| nameAr / nameEn | text | | |
| summaryAr / summaryEn | text | | One-line description |
| featuresAr / featuresEn | list of text | | Bullet points |
| specs | JSON | `{"charging":"USB"}` | Flexible: every product has different specs |
| **price** | **whole number, piasters** | `49500` = 495.00 EGP | See "money" below |
| stock | number | 20 | How many we can sell |
| isActive | yes/no | true | Hide a product without deleting it |
| createdAt / updatedAt | date | | Automatic |

### `ProductImage`
Product ↔ many images, each with `url`, `altAr`, `altEn`, `sortOrder`. (Today each product has one photo; the table is ready for more.)

### `Governorate` (delivery zones)
| Column | Example |
|---|---|
| code | `CAI` |
| nameAr / nameEn | القاهرة / Cairo |
| deliveryFee | `6000` piasters = 60 EGP |
| deliveryDaysMin / Max | 2 / 4 |
| isActive | true |

All 27 Egyptian governorates, with the fees from `requirements.md`.

### `Order`
| Column | Example | Notes |
|---|---|---|
| id | `clx…` | Internal ID, hard to guess |
| **number** | `123` → shown as `HC-2026-000123` | Auto-increments; easy to say on the phone |
| status | `NEW` | NEW → CONFIRMED → SHIPPED → DELIVERED (or CANCELLED / RETURNED) |
| paymentMethod | `COD` | COD or ONLINE |
| paymentStatus | `PENDING` | PENDING → PAID (or FAILED / REFUNDED). For COD, "cash collected" = PAID |
| customerName, customerPhone, customerEmail? | | Email optional (`?` = may be empty) |
| recipientName?, recipientPhone? | | Only when someone else receives it |
| governorateId → Governorate | | |
| area, addressLine, notes? | | Egyptian addresses: area + street + landmarks |
| subtotal, deliveryFee, total | piasters | Calculated **on the server** |
| locale | `ar` | Which language to use in emails |
| createdAt, updatedAt | | |

**Why two statuses?** Delivery and payment are separate facts: a card order can be PAID but not yet SHIPPED; a COD order can be DELIVERED but cash not yet collected.

### `OrderItem`
| Column | Why |
|---|---|
| orderId, productId | Which order, which product |
| **nameAr, nameEn, unitPrice** | **Snapshot**: copied from the product when ordered |
| quantity, lineTotal | |

**Why copy the name and price?** If we change a product's price next month, last month's orders must still show what the customer actually paid. Never calculate old orders from current product data.

### `OrderEvent`
One row each time an order changes status: `status`, `note`, `createdAt`. Powers the tracking timeline and shows the admin who changed what and when.

## Rules built into the design

1. **Money is stored as whole piasters, never decimals.** Computers store decimals like 0.1 imprecisely (0.1 + 0.2 = 0.30000000000000004). With whole numbers, 49500 + 6000 = 55500 exactly. We only divide by 100 when *displaying* a price.
2. **Unique slugs and order numbers:** the database itself refuses duplicates.
3. **Indexes** on things we search by (order status, created date, phone) keep the admin fast with thousands of orders.
4. **Deleting is restricted:** you can't delete a product that appears in orders; you hide it with `isActive = false` instead.
5. **Admin users and payments** get their own tables in Phase 6–7, added with a **migration** (a safe, recorded change to the database).
