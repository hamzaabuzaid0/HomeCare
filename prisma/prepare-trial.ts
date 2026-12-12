// Runs on Vercel before every build ("vercel-build" in package.json).
// Trial versions have their OWN database, with sample products and no real customers. This makes sure of it, and
// brings that database up to date, so a trial with new tables works by itself.
// The real store's database is never changed here: that stays a deliberate step by hand (npm run db:migrate).
import { execSync } from "node:child_process";

const TRIAL = "homecare_trial"; // the trial database's name in Neon. The real one has a different name.

if (process.env.VERCEL_ENV === "preview") {
  for (const key of ["DATABASE_URL", "DATABASE_URL_POOLED"]) {
    const address = process.env[key];
    const name = address && URL.canParse(address) ? new URL(address).pathname.slice(1) : "";
    if (name !== TRIAL) {
      console.error(`STOPPED: ${key} is not the trial database. A trial version may never use the real one.`);
      console.error("Vercel → home-care → Environment Variables → the Preview one must end in /homecare_trial.");
      process.exit(1);
    }
  }
  execSync("prisma migrate deploy", { stdio: "inherit" });
  execSync("tsx prisma/seed.ts", { stdio: "inherit" });
}
