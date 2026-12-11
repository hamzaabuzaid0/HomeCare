// Create the FIRST owner account (sign-up is disabled on the website on purpose).
// Run in your own terminal:  npm.cmd run admin:create-owner
// It asks for name, email and password. The password is typed hidden and never shown or saved
// anywhere except as a scrypt hash in the database.
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { auth } from "../src/lib/auth";
import { db } from "../src/lib/db";

async function askHidden(question: string): Promise<string> {
  stdout.write(question);
  return new Promise((resolve) => {
    let value = "";
    stdin.setRawMode?.(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    const onData = (ch: string) => {
      if (ch === "\r" || ch === "\n") {
        stdin.setRawMode?.(false);
        stdin.pause();
        stdin.off("data", onData);
        stdout.write("\n");
        resolve(value);
      } else if (ch === "\u0003") {
        process.exit(1); // Ctrl+C
      } else if (ch === "\u007f" || ch === "\b") {
        if (value.length) {
          value = value.slice(0, -1);
          stdout.write("\b \b");
        }
      } else {
        value += ch;
        stdout.write("*");
      }
    };
    stdin.on("data", onData);
  });
}

async function main() {
  if (process.argv.includes("--check")) {
    console.log(`Admin accounts in the database: ${await db.user.count()}`);
    return;
  }
  const rl = createInterface({ input: stdin, output: stdout });
  const name = (await rl.question("Owner's name: ")).trim();
  const email = (await rl.question("Owner's email (used to sign in): ")).trim().toLowerCase();
  rl.close();
  const password = await askHidden("Password (at least 10 characters, hidden): ");
  const again = await askHidden("Type the password again: ");

  if (name.length < 2 || !/^\S+@\S+\.\S+$/.test(email)) throw new Error("Please enter a name and a valid email.");
  if (password.length < 10) throw new Error("The password must be at least 10 characters.");
  if (password !== again) throw new Error("The two passwords are different.");

  await auth.api.createUser({ body: { name, email, password, role: "owner" } });
  console.log(`\n✅ Owner account created for ${email}.`);
  console.log("Next: open /ar/admin/login (or /en/admin/login), sign in, and turn on 2FA with your phone.");
}

main()
  .catch((e) => {
    console.error(`\n❌ ${e instanceof Error ? e.message : e}`);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
