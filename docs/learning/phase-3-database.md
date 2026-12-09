# Phase 3 — The database: where the store's data lives

## 1. Why a database (and not a JSON file)?

`catalog.json` worked for 8 products, but a real store needs:
- **Many people writing at once:** 20 customers ordering at the same second must not overwrite each other
- **Rules the data must obey:** no two products with the same address, no order pointing to a product that doesn't exist
- **Fast searching:** "all NEW orders from this week" across 50,000 orders in milliseconds
- **Safety:** backups, encryption, access control

**PostgreSQL** does all of this. It's free, open source and used by companies of every size. **Neon** runs it for us in the cloud (Frankfurt), so we don't manage a server.

## 2. Tables, rows, columns, relations

A database is a set of **tables**, a bit like Excel sheets:

| id | slug | nameEn | price | stock |
|---|---|---|---|---|
| clx1… | baby-nasal-aspirator | Electric Baby Nasal Aspirator | 49500 | 20 |

- **Column** = one kind of information (price)
- **Row** = one thing (one product)
- **Relation** = a column pointing to a row in another table (`Product.categoryId` → `Category.id`). That's how one category "has many" products.

Our 7 tables and why each exists: [`docs/design/database.md`](../design/database.md).

## 3. The tools

| Tool | Role |
|---|---|
| **Neon** | Hosts the PostgreSQL database in the cloud |
| **Connection string** | The database's address + username + password, in `.env.local` (never in Git) |
| **Prisma schema** (`prisma/schema.prisma`) | Describes the tables in a readable way |
| **Migration** (`prisma/migrations/`) | The SQL that creates or changes tables. Saved in Git, so every database (yours, staging, production) can be built identically |
| **Seed** (`prisma/seed.ts`) | Fills an empty database with starting data |
| **Prisma Client** | Lets our TypeScript code talk to the database with autocomplete: `db.product.findMany()` |

### Commands

| Command | What it does |
|---|---|
| `npm run db:migrate` | After changing the schema: creates a new migration and applies it |
| `npm run db:seed` | Loads/updates the starting data (safe to run again) |
| `npm run db:studio` | Opens **Prisma Studio**, a website on your computer for browsing and editing the tables. Try it! |

## 4. The flow of a page now

```
Browser asks for "/"
   → Next.js server runs page.tsx
      → getActiveProducts()  (src/lib/catalog.ts)
          → is there a cached copy less than 1 hour old? → use it
          → otherwise ask Neon: SELECT … FROM "Product" …  → cache the answer
      → builds HTML with ProductCard components
   ← sends the finished page to the browser
```

The browser **never** talks to the database directly. `src/lib/db.ts` is marked `server-only`, so the build fails if anyone tries to use it in browser code. That keeps the database password off customers' phones.

## 5. Important ideas from this phase

- **Money in piasters:** `49500`, not `495.00`. Computers store decimals imprecisely; whole numbers are exact. We divide by 100 only when *displaying* (`formatPrice`).
- **Snapshots in orders:** an order item copies the product's name and price at the moment of purchase, so old orders never change when prices do.
- **Caching:** the product list is cached for an hour (`"use cache"` + `cacheLife("hours")`). Pages are fast and the database isn't hit on every visit. Checkout will always read fresh prices and stock.
- **Migrations, not manual edits:** we never change tables by clicking around in Neon. Every change goes through a migration file in Git, so it's recorded and repeatable.
- **Pin stable versions:** npm's "latest" Prisma was an unfinished release candidate; we chose the stable 7.10.1.
- **Least access:** we connected through one connection string instead of giving tools full control of the Neon account.

## ✅ What you learned in Phase 3
- What a database is and why stores need one
- Tables, rows, columns and relations
- Schema → migration → seed → client
- Keeping secrets in `.env.local`
- How a page gets data from the database, and why caching matters
- Money as integers, order snapshots, server-only code
