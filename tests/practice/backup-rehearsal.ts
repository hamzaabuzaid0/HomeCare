// A fire drill for the backups, with a practice store: back up, lock, unlock, restore, compare.
// It needs PostgreSQL's pg_dump program, so GitHub runs it on every upload.
import assert from "node:assert/strict";
import { generateIdentity, identityToRecipient } from "age-encryption";
import { checkReader, createReader } from "../../backup/create-reader";
import { assertSame, dump, fingerprint, lock, open, restore, unlock } from "../../backup/lib";
import { startDatabase } from "./database";
import { databaseUrl } from "./settings";

const store = await startDatabase("rules");
const empty = await startDatabase("restore", { empty: true });
try {
  const from = databaseUrl("rules");
  const to = databaseUrl("restore");
  // An order with everything that could trip up a copy: Arabic, emoji, quotes, line breaks, and text that looks like a command
  const nasty = "شقة ٥ 🏠 O'Brien \"x\"\n\\restrict abc\n'); DROP TABLE \"Order\"; --\n\\\\ $1 $$ \t end";
  const a = await open(from);
  await a.query(
    `INSERT INTO "Order" (id, "paymentMethod", "customerName", "customerPhone", "governorateId", area, "addressLine", notes, subtotal, "deliveryFee", total, "updatedAt")
     SELECT 'o' || n, 'COD', $1, '01000000000', (SELECT id FROM "Governorate" LIMIT 1), 'x', $1, $1, 100, 0, 100, now() FROM generate_series(1, 450) n`,
    [nasty],
  );
  const before = await fingerprint(a);
  await a.end();

  // The backup uses its own login, which can only read
  const reader = await createReader(from);
  await checkReader(reader);
  const { sql, fingerprint: taken } = await dump(reader);
  assertSame(before, taken);
  assert.equal(taken.Order.rows, 450);

  const key = await generateIdentity();
  const locked = await lock(sql, await identityToRecipient(key));
  assert(!Buffer.from(locked).includes("01000000000"), "the locked file must not show any customer data");
  await assert.rejects(unlock(locked, await generateIdentity()), "someone else's key must not open it");
  const damaged = locked.slice();
  damaged[damaged.length - 50] ^= 1;
  await assert.rejects(unlock(damaged, key), "a damaged file must be refused, not half restored");

  assertSame(taken, await restore(to, await unlock(locked, key)));
  await assert.rejects(restore(to, sql), /already has tables/, "never on top of an existing store");

  // The restored store must also WORK: the next order number continues where the old one stopped
  const b = await open(to);
  const { rows } = await b.query<{ next: string }>(`SELECT nextval(pg_get_serial_sequence('"Order"', 'number')) AS next`);
  assert.equal(Number(rows[0].next), 451);
  await b.query(`UPDATE "Product" SET stock = stock + 1 WHERE id = (SELECT id FROM "Product" LIMIT 1)`);
  assert.throws(() => assertSame(taken, {}));
  const changed = await fingerprint(b);
  assert.throws(() => assertSame(taken, changed), /Product/, "one changed number must be noticed");
  await b.end();
  console.log("Backup fire drill passed: backed up, locked, unlocked, restored and compared.");
} finally {
  await empty.stop();
  await store.stop();
}
