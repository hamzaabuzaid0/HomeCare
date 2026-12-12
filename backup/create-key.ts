// Run ONCE:  npm run backup:create-key
// Makes a pair of keys. The public one locks backups (it goes in Git). The private one opens them (it stays with you).
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { generateIdentity, identityToRecipient } from "age-encryption";
import { KEY_FILE, PUBLIC_KEY_FILE } from "./lib";

// A second key would make all older backups impossible to open with the new file
if (existsSync(KEY_FILE) || existsSync(PUBLIC_KEY_FILE)) {
  console.error("STOPPED: there already is a key. Nothing was changed.");
  process.exit(1);
}
const key = await generateIdentity();
mkdirSync(dirname(KEY_FILE), { recursive: true });
writeFileSync(
  KEY_FILE,
  `HomeCare backup key. Keep it secret, and keep a second copy somewhere else.\nWithout this file the backups can't be opened by anyone.\n\n${key}\n`,
  { flag: "wx" },
);
writeFileSync(PUBLIC_KEY_FILE, (await identityToRecipient(key)) + "\n", { flag: "wx" });
console.log(`Done. Your private key is in:\n  ${KEY_FILE}`);
