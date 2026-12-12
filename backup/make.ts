// Makes one locked backup and PROVES it works before keeping it. GitHub runs this every night.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { startDatabase } from "../tests/practice/database";
import { databaseUrl } from "../tests/practice/settings";
import { assertSame, dump, lock, PUBLIC_KEY_FILE, restore, summary } from "./lib";

const url = process.env.BACKUP_DATABASE_URL;
if (!url) throw new Error("BACKUP_DATABASE_URL is missing");

const { sql, fingerprint } = await dump(url);
if (!fingerprint.Product?.rows || !fingerprint.Governorate?.rows) throw new Error("The store looks empty. This is not a backup worth keeping.");

// The real test: open it in a brand-new database and compare everything with the original
const database = await startDatabase("restore", { empty: true });
try {
  assertSame(fingerprint, await restore(databaseUrl("restore"), sql));
} finally {
  await database.stop();
}

mkdirSync("backup-out", { recursive: true });
const name = `homecare-${new Date().toISOString().slice(0, 16).replace(":", "")}.sql.age`;
const locked = await lock(sql, readFileSync(PUBLIC_KEY_FILE, "utf8"));
writeFileSync(`backup-out/${name}`, locked);
console.log(`Backup made, restored and compared: everything is the same.\n${name}, ${Math.round(locked.length / 1024)} KB\nRows:\n${summary(fingerprint)}`);
