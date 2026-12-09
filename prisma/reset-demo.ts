// npm run db:reset-demo
// Demo helper: deletes ALL test orders and sets every product's stock back to 20.
// Only for this learning project. A real store must never have a command like this.
import { config } from "dotenv";
config({ path: ".env.local" });

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const STOCK = Number(process.argv[2] ?? 20);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

async function main() {
  // Order items and events are deleted automatically with their order (onDelete: Cascade)
  const orders = await db.order.deleteMany({});
  const products = await db.product.updateMany({ data: { stock: STOCK } });
  console.log(`Deleted ${orders.count} test orders. Stock set to ${STOCK} for ${products.count} products.`);
  console.log("Restart the dev server (or wait up to an hour) to see the new stock on cached pages.");
}

main().finally(() => db.$disconnect());
