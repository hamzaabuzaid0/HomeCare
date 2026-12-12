// The shared parts of making and restoring a backup. See docs/runbook.md for how to use them.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";
import { Decrypter, Encrypter } from "age-encryption";
import { Client } from "pg";

/** The PRIVATE key lives outside the project, so it can never be uploaded by accident. */
export const KEY_FILE = join(homedir(), "Documents", "HomeCare backup key", "homecare-backup-key.txt");
/** The PUBLIC key can only lock, not open. That's why it may be in Git. */
export const PUBLIC_KEY_FILE = "backup/public-key.txt";

/** Saved as empty tables: who is signed in right now, and attempt counters. Worthless tomorrow, risky to keep. */
const TEMPORARY_TABLES = ["Session", "Verification", "RateLimit", "UsageLimit"];

export type Fingerprint = Record<string, { rows: number; hash: string }>;

export async function open(url: string) {
  const client = new Client({ connectionString: url });
  await client.connect();
  // The same settings on both sides, or the same moment in time would be written differently
  await client.query("SET timezone = 'UTC'; SET extra_float_digits = 1");
  return client;
}

/** Row count and a checksum of the content of every table. Two databases with the same fingerprint hold the same data. */
export async function fingerprint(client: Client): Promise<Fingerprint> {
  const { rows } = await client.query<{ tablename: string }>("SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename");
  const result: Fingerprint = {};
  for (const { tablename } of rows) {
    if (TEMPORARY_TABLES.includes(tablename)) continue;
    const { rows: lines } = await client.query<{ h: string }>(`SELECT md5(t::text) AS h FROM public."${tablename}" t ORDER BY 1`);
    result[tablename] = { rows: lines.length, hash: createHash("sha256").update(lines.map((l) => l.h).join()).digest("hex") };
  }
  return result;
}

/** Throws if anything at all is different. */
export function assertSame(original: Fingerprint, restored: Fingerprint) {
  const tables = [...new Set([...Object.keys(original), ...Object.keys(restored)])];
  const wrong = tables.filter((t) => original[t]?.hash !== restored[t]?.hash);
  if (wrong.length) throw new Error(`The restored copy is different from the original: ${wrong.join(", ")}`);
}

/** Copy a whole database to one SQL text, with PostgreSQL's own backup program. Also returns its fingerprint. */
export async function dump(url: string) {
  const client = await open(url);
  try {
    // Freeze one moment in time, so an order arriving halfway can't end up half in the backup.
    // READ ONLY: this connection couldn't change anything even by mistake.
    await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const { rows } = await client.query<{ id: string }>("SELECT pg_export_snapshot() AS id");
    const u = new URL(url);
    const local = u.hostname === "127.0.0.1";
    const sql = execFileSync(
      process.env.PG_DUMP || "pg_dump",
      [
        `--snapshot=${rows[0].id}`,
        "--schema=public",
        "--no-owner", "--no-privileges", // so it can be restored under any account name
        "--rows-per-insert=200", // plain INSERTs: restoring needs no special program
        ...TEMPORARY_TABLES.map((t) => `--exclude-table-data=public."${t}"`),
      ],
      {
        encoding: "utf8",
        maxBuffer: 1024 ** 3,
        stdio: ["ignore", "pipe", "inherit"],
        // The password travels as a setting, not in the command, where other programs could see it
        env: {
          ...process.env,
          PGHOST: u.hostname,
          PGPORT: u.port || "5432",
          PGUSER: decodeURIComponent(u.username),
          PGPASSWORD: decodeURIComponent(u.password),
          PGDATABASE: u.pathname.slice(1),
          PGTZ: "UTC",
          ...(local ? {} : { PGSSLMODE: "verify-full", PGSSLROOTCERT: "system" }),
        },
      },
    );
    return { sql, fingerprint: await fingerprint(client) };
  } finally {
    await client.end();
  }
}

/** Put a backup into an EMPTY database. All or nothing: if one line fails, the database stays empty. */
export async function restore(url: string, sql: string) {
  const client = await open(url);
  try {
    const { rows } = await client.query("SELECT 1 FROM pg_tables WHERE schemaname = 'public' LIMIT 1");
    if (rows.length) throw new Error("STOPPED: this database already has tables. A backup is only ever restored into a new, empty one.");
    await client.query(`BEGIN;\n${readable(sql)}\nCOMMIT;`);
  } finally {
    await client.end();
  }
  const check = await open(url); // a fresh connection: the backup changes some settings of the one it ran on
  try {
    return await fingerprint(check);
  } finally {
    await check.end();
  }
}

/** pg_dump wraps its output in two commands meant for the psql program, and creates a schema that always exists. */
function readable(sql: string) {
  const token = sql.match(/^\\restrict (\w+)\r?$/m)?.[1];
  const lines = token ? sql.split("\n").filter((l) => ![`\\restrict ${token}`, `\\unrestrict ${token}`].includes(l.trimEnd())) : [sql];
  return lines.join("\n").replace(/^CREATE SCHEMA public;$/m, "CREATE SCHEMA IF NOT EXISTS public;");
}

export async function lock(text: string, publicKey: string) {
  const e = new Encrypter();
  e.addRecipient(publicKey.trim());
  return e.encrypt(text);
}

export async function unlock(file: Uint8Array, keyFileText: string) {
  const key = keyFileText.split(/\r?\n/).find((l) => l.startsWith("AGE-SECRET-KEY-"));
  if (!key) throw new Error("This key file has no key in it.");
  const d = new Decrypter();
  d.addIdentity(key.trim());
  return d.decrypt(file, "text");
}

export const summary = (f: Fingerprint) => Object.entries(f).map(([t, { rows }]) => `  ${t.padEnd(22)} ${rows}`).join("\n");
