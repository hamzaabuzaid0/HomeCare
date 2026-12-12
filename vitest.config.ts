// Rule tests: they call the store's own functions directly (no browser). Run with: npm run test:rules
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import { practiceEnv } from "./tests/practice/settings";

const path = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@": path("./src"),
      // "server-only" refuses to load outside Next.js. The tests ARE the server here.
      "server-only": path("./tests/rules/support/empty.ts"),
    },
  },
  test: {
    include: ["tests/rules/**/*.test.ts"],
    globalSetup: "tests/rules/support/global-setup.ts",
    setupFiles: "tests/rules/support/setup.ts",
    env: { ...practiceEnv("rules"), TZ: "UTC" }, // Vercel's servers run on UTC too
    fileParallelism: false, // the tests share one database, so one file at a time
  },
});
