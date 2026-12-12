// Stand-ins for the parts that only exist inside a running Next.js website.
import { afterAll, beforeEach, vi } from "vitest";
import { assertPractice } from "../../practice/settings";
import { request } from "./request";

assertPractice(process.env.DATABASE_URL);
assertPractice(process.env.DATABASE_URL_POOLED);

vi.mock("next/headers", () => ({ headers: async () => request.headers, cookies: async () => ({ get: () => undefined, set: () => {} }) }));
vi.mock("next/cache", () => ({
  updateTag: (tag: string) => request.refreshedTags.push(tag),
  revalidateTag: (tag: string) => request.refreshedTags.push(tag),
  refresh: () => {},
  cacheLife: () => {},
  cacheTag: () => {},
}));
vi.mock("next/server", async (original) => ({
  ...(await original<typeof import("next/server")>()),
  after: (work: () => unknown) => request.afterwards.push(work),
}));
vi.mock("next/root-params", () => ({ lang: async () => "en" }));

// No test may reach the real internet. A test that expects a call replaces this with its own answer.
beforeEach(() => {
  request.reset();
  vi.stubGlobal("fetch", async (url: unknown) => {
    throw new Error(`This test tried to reach the internet: ${String(url)}`);
  });
});

afterAll(async () => {
  const { db } = await import("@/lib/db");
  await db.$disconnect();
});
