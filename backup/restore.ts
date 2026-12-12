// npm run backup:restore -- "path/to/homecare-….sql.age"
//   Opens the backup in a temporary database on this computer and shows what's in it. Changes nothing.
// With RESTORE_DATABASE_URL set to a NEW, EMPTY database, it puts the backup there instead (see docs/runbook.md).
import { readFileSync } from "node:fs";
import { startDatabase } from "../tests/practice/database";
import { databaseUrl } from "../tests/practice/settings";
import { KEY_FILE, open, restore, summary, unlock } from "./lib";

const file = process.argv[2];
if (!file) {
  console.error('Which backup? Example: npm run backup:restore -- "C:/Users/me/Downloads/homecare-2026-12-13T0117.sql.age"');
  process.exit(1);
}
const sql = await unlock(readFileSync(file), readFileSync(process.env.BACKUP_KEY_FILE || KEY_FILE, "utf8"));
const target = process.env.RESTORE_DATABASE_URL;
const database = target ? null : await startDatabase("restore", { empty: true });
try {
  const url = target ?? databaseUrl("restore");
  console.log(`The backup opens and restores. Rows:\n${summary(await restore(url, sql))}`);
  const client = await open(url);
  const { rows } = await client.query<{ last: Date | null }>('SELECT max("createdAt") AS last FROM "Order"');
  await client.end();
  console.log(`Newest order in it: ${rows[0].last?.toISOString() ?? "none"}`);
  console.log(target ? "It is now in the database you chose." : "This was only a check: the temporary database is gone again.");
} finally {
  await database?.stop();
}
