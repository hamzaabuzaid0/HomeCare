// Handling orders, the daily work of the team. Plus messages and customers, which come from orders.
import type { Page } from "@playwright/test";
import { db, dictionaries, expect, fill, formatPrice, makeOrder, MASSAGER, outside, setProduct, test } from "../practice/test";
import { signedIn } from "./support";

const en = dictionaries.en;
const t = en.admin;
const numberOf = (o: { number: number }) => `HC-${new Date().getFullYear()}-${String(o.number).padStart(6, "0")}`;
const egp = (amount: number) => formatPrice(amount * 100, "en");
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const stock = async () => (await db.product.findUniqueOrThrow({ where: { slug: MASSAGER.slug } })).stock;

test.use({ storageState: signedIn("owner") });

test("an order from new to delivered and paid in cash", async ({ page }) => {
  const order = await makeOrder({ customerEmail: "sara@example.com", notes: "Ring twice" }, MASSAGER.slug, 2);
  await page.goto("/en/admin/orders");
  await page.getByRole("link", { name: numberOf(order) }).click();
  const main = page.getByRole("main");
  await expect(main).toContainText("Sara Practice");
  await expect(main).toContainText("01012345678"); // the team needs the full number
  await expect(main).toContainText("Ring twice");
  await expect(main).toContainText(`${MASSAGER.name_en} × 2`);
  await expect(main).toContainText(egp(2050));

  await press(page, t.order.to.CONFIRMED);
  await press(page, t.order.to.SHIPPED);
  await press(page, t.order.to.DELIVERED);
  await press(page, t.order.collectCash);
  await expect(main).toContainText(`${t.orders.methods.COD} · ${t.orders.paymentStatus.PAID}`);
  await expect(page.getByRole("button", { name: t.order.collectCash })).toHaveCount(0);

  const history = page.getByRole("main").getByRole("list").filter({ hasText: "Practice Owner" });
  for (const s of ["NEW", "CONFIRMED", "SHIPPED", "DELIVERED"] as const) await expect(history).toContainText(en.order.status[s]);
  expect(await db.order.findUniqueOrThrow({ where: { id: order.id } })).toMatchObject({ status: "DELIVERED", paymentStatus: "PAID" });
  await expect.poll(async () => (await outside.calls("api.resend.com")).length).toBe(2); // shipped, delivered
});

test("cancelling: needs a reason and a confirmation, then puts the stock back", async ({ page }) => {
  const order = await makeOrder({ customerEmail: "sara@example.com" }, MASSAGER.slug, 2);
  expect(await stock()).toBe(18);
  await page.goto(`/en/admin/orders/${order.id}`);
  await press(page, t.order.to.CANCELLED);
  await expect(page.getByText(t.order.reasonMissing)).toBeVisible();
  await page.getByLabel(t.order.reason).fill("Didn't answer 3 calls");

  page.once("dialog", (d) => d.dismiss()); // "are you sure?" → no
  await press(page, t.order.to.CANCELLED);
  expect(await stock()).toBe(18);
  page.once("dialog", (d) => d.accept()); // → yes
  await press(page, t.order.to.CANCELLED);
  await expect(page.getByText(t.order.closed)).toBeVisible();
  await expect(page.getByRole("main")).toContainText("Didn't answer 3 calls");
  expect(await stock()).toBe(20);
});

test("returning a paid order asks for the money back, and the dashboard reminds you", async ({ page }) => {
  const order = await makeOrder({ status: "DELIVERED", paymentStatus: "PAID" });
  page.on("dialog", (d) => d.accept());
  await page.goto(`/en/admin/orders/${order.id}`);
  await page.getByLabel(t.order.reason).fill("Broken on arrival");
  await press(page, t.order.to.RETURNED);
  await expect(page.getByText(t.order.refundCash)).toBeVisible();

  await page.goto("/en/admin/dashboard");
  await page.getByRole("link", { name: numberOf(order) }).click();
  await press(page, t.order.markRefunded);
  await expect(page.getByText(t.order.refundCash)).toHaveCount(0);
  await expect(page.getByRole("main")).toContainText(t.orders.paymentStatus.REFUNDED);
});

test("an unpaid card order can't be confirmed yet", async ({ page }) => {
  const order = await makeOrder({ paymentMethod: "ONLINE" });
  await page.goto(`/en/admin/orders/${order.id}`);
  await expect(page.getByText(t.order.waitingPayment)).toBeVisible();
  await expect(page.getByRole("button", { name: t.order.to.CONFIRMED })).toHaveCount(0);
});

test("two people on the same order: the second one is told, nothing happens twice", async ({ page }) => {
  const order = await makeOrder();
  await page.goto(`/en/admin/orders/${order.id}`);
  await db.order.update({ where: { id: order.id }, data: { status: "CONFIRMED" } }); // a colleague was faster
  await press(page, t.order.to.CONFIRMED);
  await expect(page.getByText(t.order.conflict)).toBeVisible();
  await expect(page.getByRole("button", { name: t.order.to.SHIPPED })).toBeVisible(); // already shows the new state
});

test("WhatsApp opens with the customer's number and a ready text", async ({ page, context }) => {
  await context.route("https://wa.me/**", (r) => r.fulfill({ body: "WhatsApp" }));
  const order = await makeOrder({ locale: "ar" });
  await page.goto(`/en/admin/orders/${order.id}`);
  const tab = page.waitForEvent("popup");
  await press(page, fill(t.order.whatsappSend, { event: t.messages.event.placed }));
  const whatsapp = await tab;
  await whatsapp.waitForURL(/wa\.me/);
  const url = new URL(whatsapp.url());
  expect(url.pathname).toBe("/201012345678");
  expect(url.searchParams.get("text")).toContain("أهلاً Sara Practice"); // in the customer's language, not the admin's
  await expect(page.getByRole("link", { name: t.order.call })).toHaveAttribute("href", "tel:01012345678");
});

test("the list: status tabs, search by number, phone and name, pages", async ({ page }) => {
  await setProduct(MASSAGER.slug, { stock: 100 });
  for (let i = 0; i < 21; i++) await makeOrder();
  const special = await makeOrder({ customerName: "Mona <b>Special</b>", customerPhone: "01555555555", status: "SHIPPED" });
  const rows = page.locator("tbody tr:visible");
  await page.goto("/en/admin/orders");
  await expect(rows).toHaveCount(20);
  await expect(page.getByText(fill(t.orders.page, { page: 1, pages: 2, total: 22 }))).toBeVisible();
  await page.getByRole("link", { name: t.orders.next, exact: true }).click();
  await expect(rows).toHaveCount(2);
  await page.getByRole("link", { name: t.orders.prev }).click();
  await expect(rows).toHaveCount(20);

  await page.getByRole("navigation", { name: t.orders.status }).getByRole("link", { name: en.order.status.SHIPPED }).click();
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText("Mona <b>Special</b>"); // shown as plain text, never run as code

  const search = page.getByRole("textbox", { name: t.orders.search });
  for (const q of [numberOf(special), String(special.number), "+20 155 555 5555", "٠١٥٥٥٥٥٥٥٥٥", "mona"]) {
    await page.goto("/en/admin/orders");
    await search.fill(q);
    await press(page, t.orders.searchButton);
    await expect(rows, q).toHaveCount(1);
    await expect(rows, q).toContainText("Mona");
  }
  await search.fill("nobody at all");
  await search.press("Enter");
  await expect(page.getByText(t.orders.empty)).toBeVisible();
});

test("a failed email is easy to find, read and send again", async ({ page, alarm }) => {
  await outside.reset(["api.resend.com"]);
  const order = await makeOrder({ customerEmail: "sara@example.com", status: "CONFIRMED" });
  await page.goto(`/en/admin/orders/${order.id}`);
  await press(page, t.order.to.SHIPPED);
  await expect(page.getByRole("button", { name: t.order.to.DELIVERED })).toBeVisible(); // the order moved on anyway
  await expect.poll(() => db.message.count({ where: { status: "FAILED" } })).toBe(1);

  await page.goto("/en/admin/messages");
  await page.getByRole("link", { name: t.messages.onlyProblems }).click();
  const message = page.getByRole("main").getByRole("listitem");
  await expect(message).toContainText(t.messages.status.FAILED);
  await expect(message).toContainText("practice failure"); // the reason
  await message.getByText(t.messages.preview).click();
  await expect(page.frameLocator("iframe").getByText(numberOf(order)).first()).toBeVisible();

  await outside.reset();
  await message.getByRole("button", { name: t.messages.retry }).click();
  await expect(page.getByText(t.messages.empty)).toBeVisible(); // no problems left
  await page.getByRole("link", { name: t.messages.all, exact: true }).click();
  await expect(message).toContainText(t.messages.status.SENT);
  await expect(message).toContainText(fill(t.messages.attempts, { count: 2 }));
  expect(await outside.calls("api.resend.com")).toHaveLength(1);
  alarm.length = 0; // the preview refuses to run scripts inside an email, and says so: exactly right
});

test("customers: grouped by phone, what they spent, sorting, search, their orders", async ({ page }) => {
  await makeOrder({ customerName: "Sara Old Name", createdAt: new Date(Date.now() - 86_400_000) });
  await makeOrder({ customerName: "Sara New Name" });
  await makeOrder({ status: "CANCELLED" , customerName: "Sara New Name", createdAt: new Date(Date.now() - 3_600_000) });
  await makeOrder({ customerName: "Mona Big", customerPhone: "01555555555", total: 9000_00, createdAt: new Date(Date.now() - 172_800_000) });
  await page.goto("/en/admin/customers");
  const rows = page.locator("tbody tr:visible");
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText("Sara New Name"); // newest first, with the latest name
  await expect(rows.first()).toContainText(egp(2 * 1055)); // the cancelled one isn't counted
  await page.getByRole("link", { name: t.customers.top }).click();
  await expect(rows.first()).toContainText("Mona Big");

  await page.getByRole("textbox", { name: t.customers.search }).fill("+201012345678");
  await press(page, t.orders.searchButton);
  await expect(rows).toHaveCount(1);
  await rows.getByRole("link", { name: t.customers.viewOrders }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(t.orders.title);
  await expect(rows).toHaveCount(3);
});
