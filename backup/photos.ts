// Saves the product photos that were uploaded in the admin (the first 8 products' photos are already in Git).
// They are public pictures, so they don't need a lock. GitHub runs this once a week.
import { mkdirSync, writeFileSync } from "node:fs";
import { basename } from "node:path";
import { open } from "./lib";

const client = await open(process.env.BACKUP_DATABASE_URL!);
const { rows } = await client.query<{ url: string }>(`SELECT DISTINCT url FROM "ProductImage" WHERE url LIKE 'https://%' ORDER BY url`);
await client.end();
mkdirSync("backup-out/photos", { recursive: true });
for (const { url } of rows) {
  const { hostname, pathname } = new URL(url);
  if (!hostname.endsWith(".public.blob.vercel-storage.com")) throw new Error(`Unexpected photo address: ${hostname}`);
  const r = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error(`Photo ${pathname} answered ${r.status}`);
  writeFileSync(`backup-out/photos/${basename(pathname)}`, Buffer.from(await r.arrayBuffer()));
}
// The address list says which file belongs to which photo in the database
writeFileSync("backup-out/photos/addresses.txt", rows.map((r) => r.url).join("\n") + "\n");
console.log(`${rows.length} uploaded photos saved.`);
