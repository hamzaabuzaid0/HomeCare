// Browser tests: a real Chrome clicks through the practice store. Run with: npm run test:site
import { defineConfig, devices } from "@playwright/test";
import { SITE_URL } from "./tests/practice/settings";

const CI = !!process.env.CI;

export default defineConfig({
  testDir: "tests",
  outputDir: "test-results/browser",
  workers: 1, // one shop, one till: tests that sell the same products must take turns
  forbidOnly: CI, // a forgotten ".only" would silently skip everything else
  retries: CI ? 1 : 0,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: CI ? [["list"], ["html", { outputFolder: "test-results/report", open: "never" }]] : [["list"]],
  use: {
    ...devices["Desktop Chrome"],
    baseURL: SITE_URL,
    timezoneId: "Africa/Cairo",
    trace: "retain-on-failure", // a recording of what went wrong
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "shop", testMatch: "shop/**/*.spec.ts" },
    { name: "phone", testMatch: "shop/**/*.spec.ts", grep: /@phone/, use: { ...devices["Pixel 7"] } },
    { name: "sign-in", testMatch: "admin/sign-in.setup.ts" }, // signs in once, the admin tests reuse it
    { name: "admin", testMatch: "admin/**/*.spec.ts", dependencies: ["sign-in"] },
  ],
  webServer: {
    command: "node node_modules/tsx/dist/cli.mjs tests/practice/site.ts",
    url: `${SITE_URL}/robots.txt`,
    timeout: 300_000,
    reuseExistingServer: !CI, // "npm run practice" in another window makes repeated runs faster
    stdout: "pipe",
    gracefulShutdown: { signal: "SIGTERM", timeout: 10_000 },
  },
});
