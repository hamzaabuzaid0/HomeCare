// Run once:  npm run backup:create-login
// Makes a database login that can READ everything and change nothing, for the nightly backup on GitHub.
// Its address goes straight to the clipboard, so the password is never shown on screen or saved in a file.
// Running it again gives the same login a NEW password (the old one stops working).
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { config } from "dotenv";
import { Client } from "pg";

export const READER = "backup_reader";

export async function createReader(ownerUrl: string) {
  const password = randomBytes(32).toString("base64url"); // only letters, digits, - and _: safe inside SQL and addresses
  const url = new URL(ownerUrl);
  const owner = new Client({ connectionString: ownerUrl });
  await owner.connect();
  try {
    await owner.query("BEGIN");
    const { rowCount } = await owner.query("SELECT 1 FROM pg_roles WHERE rolname = $1", [READER]);
    await owner.query(`${rowCount ? "ALTER" : "CREATE"} ROLE ${READER} LOGIN PASSWORD '${password}' CONNECTION LIMIT 5`);
    await owner.query(`ALTER ROLE ${READER} SET default_transaction_read_only = on`);
    await owner.query(`GRANT USAGE ON SCHEMA public TO ${READER}`);
    await owner.query(`GRANT SELECT ON ALL TABLES IN SCHEMA public TO ${READER}`);
    await owner.query(`GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO ${READER}`);
    // Tables we add in the future too, or the backup would stop working after the next change
    await owner.query(`ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO ${READER}`);
    await owner.query(`ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON SEQUENCES TO ${READER}`);
    await owner.query("COMMIT");
  } finally {
    await owner.end();
  }
  url.username = READER;
  url.password = password;
  url.hostname = url.hostname.replace("-pooler.", "."); // a backup needs the direct line, not the shared one
  return url.href;
}

/** Proves the promise: it can read, and every way of changing something is refused. */
export async function checkReader(url: string) {
  const c = new Client({ connectionString: url });
  await c.connect();
  try {
    const { rows } = await c.query<{ n: number }>('SELECT count(*)::int AS n FROM "Product"');
    if (!rows[0].n) throw new Error("The login works but sees no products");
    await c.query("SET default_transaction_read_only = off"); // it may lift its own brake, so test what's behind it
    for (const attack of ['UPDATE "Product" SET price = price', 'DELETE FROM "Order"', 'DROP TABLE "Order"', "CREATE TABLE public.hack (id int)", "CREATE ROLE hack"]) {
      await c.query("BEGIN");
      const refused = await c.query(attack).then(() => false, (e: { code?: string }) => e.code === "42501");
      await c.query("ROLLBACK");
      if (!refused) throw new Error(`The login could do this, and it must not: ${attack}`);
    }
  } finally {
    await c.end();
  }
}

if (process.argv[1]?.endsWith("create-reader.ts")) {
  config({ path: ".env.local", quiet: true });
  const url = await createReader(process.env.DATABASE_URL!);
  await checkReader(url);
  execFileSync("clip.exe", { input: url });
  console.log("Login made and checked: it can read, and can't change anything. Its address is on the clipboard.");
}
