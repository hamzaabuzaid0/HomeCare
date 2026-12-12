// Creates the practice owner and staff member, the same way the real owner account was created.
// Runs on its own, before the website starts (see site.ts).
import { auth } from "../../src/lib/auth";
import { db } from "../../src/lib/db";
import { PEOPLE } from "./people";
import { assertPractice } from "./settings";

async function main() {
  assertPractice(process.env.DATABASE_URL);
  assertPractice(process.env.DATABASE_URL_POOLED);
  for (const { name, email, password, role } of Object.values(PEOPLE)) {
    await auth.api.createUser({ body: { name, email, password, role } });
  }
  await db.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
