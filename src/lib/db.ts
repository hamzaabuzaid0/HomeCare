// One shared database client for the whole app.
// "server-only" makes the build fail if any browser code tries to import this file,
// so the database (and its password) can never leak to the customer's browser.
import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

function createClient() {
  // The website prefers the POOLED address: a connection-sharing gateway built for servers that start many
  // short-lived copies (like Vercel). Migrations (prisma.config.ts) keep using the direct DATABASE_URL.
  const connectionString = process.env.DATABASE_URL_POOLED || process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is missing. Copy .env.example to .env.local and fill it in.");
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
    // When many people order at the same moment, each order waits for its turn at the database.
    // Prisma's default is to give up after 2 seconds of waiting (and 5 seconds of working), which made
    // 2 of 15 orders fail in the load test with 500 shoppers. 10 seconds is still far below the time a
    // shopper would give up, and much better than an error message.
    transactionOptions: { maxWait: 10_000, timeout: 10_000 },
  });
}

// In development, Next.js reloads files on every save. Keeping the client on globalThis
// stops it from opening a new database connection each time.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
