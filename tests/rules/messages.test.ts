// Emails, Telegram alerts and WhatsApp texts.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { customerEmail, newOrderAlert, whatsappText, type CustomerEvent } from "@/lib/message-templates";
import { deliver, notifyOrder, orderForMessage } from "@/lib/notify";
import { order, reset } from "./support/data";
import { request } from "./support/request";

const sent: string[] = [];
const service = (answer = () => Response.json({ ok: true })) =>
  vi.stubGlobal("fetch", async (url: string) => {
    sent.push(new URL(url).host);
    return answer();
  });
const messages = () => db.message.findMany({ orderBy: { channel: "asc" }, select: { channel: true, status: true, attempts: true, error: true } });

beforeEach(async () => {
  await reset();
  sent.length = 0;
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("sending", () => {
  it("saves first, sends after the customer got their answer", async () => {
    service();
    const o = await order({ email: "c@example.com" });
    await notifyOrder(o.id, "placed", { alertOwner: true });
    expect(sent).toHaveLength(0);
    expect((await messages()).map((m) => m.status)).toEqual(["QUEUED", "QUEUED"]);
    await request.finish();
    expect(sent.sort()).toEqual(["api.resend.com", "api.telegram.org"]);
    expect((await messages()).every((m) => m.status === "SENT" && m.attempts === 1)).toBe(true);
  });

  it("the same news twice is sent once", async () => {
    service();
    const o = await order({ email: "c@example.com" });
    for (let i = 0; i < 2; i++) {
      await notifyOrder(o.id, "placed", { alertOwner: true });
      await request.finish();
    }
    expect(sent).toHaveLength(2);
  });

  it("no email address: skipped, with the reason", async () => {
    service();
    await notifyOrder((await order()).id, "placed");
    await request.finish();
    expect(await messages()).toEqual([{ channel: "EMAIL", status: "SKIPPED", attempts: 0, error: "Customer gave no email" }]);
    expect(sent).toHaveLength(0);
  });

  it("a failure is saved with its reason, and Retry works", async () => {
    service(() => Response.json({ message: "quota reached" }, { status: 429 }));
    await notifyOrder((await order({ email: "c@example.com" })).id, "placed");
    await request.finish();
    expect(await messages()).toMatchObject([{ status: "FAILED", error: "Resend 429: quota reached" }]);

    service();
    const { id } = await db.message.findFirstOrThrow();
    await deliver(id);
    expect(await messages()).toMatchObject([{ status: "SENT", error: null, attempts: 2 }]);
    await deliver(id); // already sent: never again
    expect(sent).toHaveLength(2);
  });

  it("pressing Retry twice at the same moment sends one email", async () => {
    service(() => new Response("{}", { status: 500 }));
    await notifyOrder((await order({ email: "c@example.com" })).id, "placed");
    await request.finish();
    sent.length = 0;
    service();
    const { id } = await db.message.findFirstOrThrow();
    await Promise.all([deliver(id), deliver(id)]);
    expect(sent).toHaveLength(1);
  });

  it("a problem with messages never breaks the order", async () => {
    await expect(notifyOrder("does-not-exist", "placed")).resolves.toBeUndefined();
  });
});

describe("what they say", () => {
  const events: CustomerEvent[] = ["placed", "paid", "shipped", "delivered", "cancelled"];

  it.each(["ar", "en"] as const)("every text in %s is complete", async (locale) => {
    const o = (await orderForMessage((await order({ locale })).id, "a reason"))!;
    for (const e of events) {
      const { subject, html } = customerEmail(o, e);
      expect(subject).toContain(o.number);
      for (const s of [subject, html, whatsappText(o, e)]) expect(s).not.toMatch(/\{\w+\}|undefined|NaN/);
      expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
      expect(html).toContain(o.link);
    }
    expect(customerEmail(o, "cancelled").html).toContain("a reason");
    expect(customerEmail(o, "shipped").html).not.toContain("a reason");
  });

  it("hides most of the phone number in emails", async () => {
    const o = (await orderForMessage((await order()).id))!;
    expect(customerEmail(o, "placed").html).toContain("010*****678");
    expect(customerEmail(o, "placed").html).not.toContain("01012345678");
  });

  it("a customer can't hide code in their name or address", async () => {
    const evil = '<img src=x onerror="alert(1)">';
    const o = (await orderForMessage((await order({ name: evil, area: evil })).id, evil))!;
    expect(customerEmail(o, "cancelled").html).not.toContain("<img");
  });

  it("the alert to the owner has the number, the total and a link", async () => {
    const o = (await orderForMessage((await order()).id))!;
    const text = newOrderAlert(o, "http://x/admin");
    for (const part of [o.number, "EGP 2,050", "Cash on delivery", "× 2", "http://x/admin"]) expect(text).toContain(part);
  });
});
