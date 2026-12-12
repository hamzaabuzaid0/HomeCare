// A real PostgreSQL (the same version the live store uses) that lives in a temporary folder.
// Started before the tests, filled with the normal tables and the 8 products, thrown away afterwards.
import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, rmSync } from "node:fs";
import { connect } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import EmbeddedPostgres from "embedded-postgres";
import { assertPractice, DATABASES, databaseUrl, practiceEnv, type PracticeName } from "./settings";

/** `empty`: no tables at all, for restoring a backup into. */
export async function startDatabase(which: PracticeName, { empty = false } = {}) {
  const { port, name } = DATABASES[which];
  const folder = join(tmpdir(), `homecare-${name}`);
  const switchOff = await offSwitch(folder);
  // If the last run was cut off, its database may still be running in our temporary folder: close it first
  if (existsSync(join(folder, "postmaster.pid")) && (await isOpen(port))) switchOff();
  if (await isOpen(port)) throw new Error(`Port ${port} is busy. Is another test run still going?`);
  rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  const log: string[] = [];
  const pg = new EmbeddedPostgres({
    databaseDir: folder,
    user: "practice",
    password: "practice",
    port,
    persistent: false,
    autoRehydrateSymlinks: true,
    initdbFlags: ["--encoding=UTF8", "--locale=C"],
    // Same clock as the live database (UTC), and no waiting for the disk: this data is disposable
    postgresFlags: ["-c", "timezone=UTC", "-c", "fsync=off", "-c", "listen_addresses=127.0.0.1"],
    onLog: (m) => log.push(String(m)),
    onError: (m) => log.push(String(m)),
  });
  try {
    await pg.initialise();
    await pg.start();
    await pg.createDatabase(name);
    if (!empty) prepare(which);
  } catch (e) {
    console.error(log.join("\n").slice(-3000));
    switchOff();
    await pg.stop().catch(() => {});
    throw e;
  }
  return {
    async stop() {
      switchOff();
      await pg.stop().catch(() => {});
      rmSync(folder, { recursive: true, force: true, maxRetries: 5 });
    },
  };
}

/** PostgreSQL's own "stop now" command. Simply killing it on Windows can leave helper processes holding the port. */
async function offSwitch(folder: string) {
  const { pg_ctl } = (await import(`@embedded-postgres/${process.platform === "win32" ? "windows" : process.platform}-${process.arch}`)) as { pg_ctl: string };
  if (process.platform !== "win32") chmodSync(pg_ctl, 0o755);
  return () => {
    if (!existsSync(join(folder, "postmaster.pid"))) return;
    try {
      execFileSync(pg_ctl, ["stop", "-D", folder, "-m", "immediate", "-w"], { stdio: "ignore" });
    } catch {} // it was already off
  };
}

const isOpen = (port: number) =>
  new Promise<boolean>((resolve) => {
    const socket = connect(port, "127.0.0.1");
    socket.once("connect", () => { socket.destroy(); resolve(true); }).once("error", () => resolve(false));
  });

/** Create the tables with the SAME migration files as the live store, then add products and governorates. */
function prepare(which: PracticeName) {
  assertPractice(databaseUrl(which));
  const env = { ...process.env, ...practiceEnv(which) };
  const run = (script: string, ...args: string[]) => execFileSync(process.execPath, [script, ...args], { env, stdio: ["ignore", "pipe", "inherit"] });
  run("node_modules/prisma/build/index.js", "migrate", "deploy");
  run("node_modules/tsx/dist/cli.mjs", "prisma/seed.ts");
}
