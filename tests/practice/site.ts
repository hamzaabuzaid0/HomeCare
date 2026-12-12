// Opens the practice store: database + fake outside world + a real production build of the website,
// on http://localhost:3100. Playwright starts this by itself; to look around by hand: npm run practice
import { execFileSync, spawn } from "node:child_process";
import { startDatabase } from "./database";
import { startOutsideWorld } from "./outside-world";
import { practiceEnv, SITE_PORT, SITE_URL } from "./settings";

const env: NodeJS.ProcessEnv = {
  ...process.env,
  ...practiceEnv("site"),
  NODE_ENV: "production",
  TZ: "UTC",
  NEXT_DIST_DIR: ".next-practice",
  NODE_OPTIONS: "--require ./tests/practice/no-internet.cjs",
};
const node = (args: string[], change: Partial<NodeJS.ProcessEnv> = {}) =>
  execFileSync(process.execPath, args, { env: { ...env, ...change } as NodeJS.ProcessEnv, stdio: ["ignore", "ignore", "inherit"] });

async function main() {
  const outside = await startOutsideWorld();
  const database = await startDatabase("site");
  const running: { website?: ReturnType<typeof spawn> } = {};
  let closing = false;
  const close = async (code: number) => {
    if (closing) return;
    closing = true;
    running.website?.kill();
    outside.stop();
    await database.stop();
    process.exit(code);
  };
  process.on("SIGINT", () => void close(0));
  process.on("SIGTERM", () => void close(0));

  try {
    node(["node_modules/tsx/dist/cli.mjs", "--conditions=react-server", "tests/practice/accounts.ts"], { NODE_OPTIONS: "" });
    node(["node_modules/next/dist/bin/next", "build"]);
  } catch (e) {
    console.error(e);
    return close(1);
  }
  running.website = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(SITE_PORT)], { env, stdio: ["ignore", "inherit", "inherit"] });
  running.website.on("exit", (code) => void close(code ?? 1));
  console.log(`Practice store: ${SITE_URL}`);
}

void main();
