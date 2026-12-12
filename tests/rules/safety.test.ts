// The most important test of all: the tests themselves can't touch the real store.
import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { assertPractice, databaseUrl, practiceEnv } from "../practice/settings";

describe("the practice store is sealed off", () => {
  it.each([undefined, "", "postgresql://u:p@ep-x.eu-central-1.aws.neon.tech/neondb", "postgresql://u:p@127.0.0.1:5432/homecare", "postgresql://u:p@evil.com/practice_rules"])(
    "refuses the database address %s",
    (url) => expect(() => assertPractice(url)).toThrow("STOPPED"),
  );

  it("accepts only its own databases", () => {
    expect(() => assertPractice(databaseUrl("rules"))).not.toThrow();
    expect(() => assertPractice(databaseUrl("site"))).not.toThrow();
  });

  it("never passes on a real key from .env.local", () => {
    const real = existsSync(".env.local") ? parseEnv(readFileSync(".env.local", "utf8")) : {};
    for (const which of ["rules", "site"] as const) {
      const practice = practiceEnv(which);
      const leaked = Object.keys(real).filter((k) => real[k] && practice[k] === real[k]);
      expect(leaked).toEqual([]); // names only: a failing test must not print a key
      const missing = Object.keys(real).filter((k) => !(k in practice));
      expect(missing).toEqual([]);
    }
  });

  it("blocks the internet", async () => {
    await expect(fetch("https://api.telegram.org")).rejects.toThrow("tried to reach the internet");
  });
});
