// Things break on purpose here: the customer must see a friendly page, we must hear about it,
// and the report may not contain anything about the customer.
import { db, expect, LOCALES, makeOrder, outside, test } from "../practice/test";

type Sent = { exception: { values: { type: string; value: string }[] }; tags?: Record<string, string>; request?: { url: string } };
/** The reports that arrived at (the stand-in for) Sentry. An envelope is: header, item header, report, each on its own line. */
const reports = async () =>
  (await outside.calls("sentry")).map((c) => {
    const lines = String(c.body).split("\n");
    return { raw: String(c.body), report: JSON.parse(lines[2]) as Sent };
  });
const oneReport = async (about: RegExp) => {
  await expect.poll(async () => (await reports()).filter((r) => about.test(r.raw)).length, { timeout: 10_000 }).toBeGreaterThan(0);
  const found = (await reports()).find((r) => about.test(r.raw))!;
  // Checked on the report as it leaves: Sentry's library changes it once more after our own filter
  expect(found.raw, "Sentry is told not to store the visitor's internet address").toContain('"infer_ip":"never"');
  return found;
};

for (const locale of LOCALES) {
  test(`a page crashes on the server: friendly page in ${locale}, one safe report, and "try again" works`, async ({ page, alarm }) => {
    const order = await makeOrder({ customerName: "Sara Secret", customerPhone: "01012345678", locale });
    await db.$executeRawUnsafe(`ALTER TABLE "OrderItem" RENAME TO "OrderItem_gone"`);
    try {
      await page.goto(`/${locale}/order/${order.id}`);
      await expect(page.getByRole("heading", { name: locale === "ar" ? "حصلت مشكلة عندنا" : "Something went wrong on our side" })).toBeVisible();
      await expect(page.locator("html")).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
    } finally {
      await db.$executeRawUnsafe(`ALTER TABLE "OrderItem_gone" RENAME TO "OrderItem"`);
    }
    const { raw, report } = await oneReport(/Prisma/);
    expect(report.tags?.route).toContain("/order/[id]");
    expect(raw).not.toContain(order.id);
    expect(raw).not.toMatch(/Sara|01012345678|198\.51\./);
    expect((await reports()).length, "the browser must not report the same crash again").toBe(1);

    await page.getByRole("button", { name: locale === "ar" ? "جرّب تاني" : "Try again" }).click();
    await expect(page.getByText(/HC-\d{4}-/).first()).toBeVisible();
    expect(alarm.length).toBeGreaterThan(0);
    alarm.length = 0; // the crash we caused
  });
}

test("something breaks in the customer's browser: reported once, without the address details", async ({ page, alarm }) => {
  const downloads: string[] = [];
  page.on("request", (r) => downloads.push(r.url()));
  await page.goto("/en/search?q=sara@secret.com");
  await page.waitForLoadState("networkidle");
  const before = downloads.length;
  await page.evaluate(() => { setTimeout(() => { throw new TypeError("practice crash for sara@secret.com"); }); });
  const { raw, report } = await oneReport(/practice crash/);
  expect(report.exception.values[0]).toMatchObject({ type: "TypeError", value: "practice crash for [email]" });
  expect(report.request?.url).toMatch(/\/en\/search$/);
  expect(raw).not.toContain("secret.com");
  expect(downloads.slice(before).some((u) => u.endsWith(".js")), "Sentry's library is downloaded only now").toBe(true);
  expect(downloads.slice(before).some((u) => u.endsWith("/api/problem"))).toBe(true);
  alarm.length = 0;
});

test("a page that breaks again and again sends at most 5 reports", async ({ page, alarm }) => {
  await page.goto("/en");
  await page.evaluate(() => { for (let i = 0; i < 30; i++) setTimeout(() => { throw new Error(`storm ${i}`); }, i * 10); });
  await oneReport(/storm 4/);
  await page.waitForTimeout(1000);
  expect((await reports()).length).toBe(5);
  alarm.length = 0;
});

test("strangers can't use our report address for something else", async ({ request }) => {
  const post = async (data: string) => (await request.post("/api/problem", { data, headers: { "content-type": "text/plain" } })).status();
  expect(await post("hello")).toBe(400);
  expect(await post(`{"dsn":"https://key@evil.example/1"}\n{}\n{}`)).toBe(400);
  expect(await post("x".repeat(200_000))).toBe(413);
  expect(await reports()).toEqual([]);
});
