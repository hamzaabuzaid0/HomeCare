// Messages from Paymob: only believed when the signature is right.
import { createHmac } from "node:crypto";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/paymob/return/route";
import { POST } from "@/app/api/paymob/webhook/route";
import { db } from "@/lib/db";
import { signedReturnUrl, signedWebhook } from "../practice/paymob";
import { onlineOrder, orderNow, reset } from "./support/data";

beforeEach(reset);
const send = (w: { url: string; body: string }) => POST(new NextRequest(w.url, { method: "POST", body: w.body }));

describe("the message from Paymob's server", () => {
  it("marks the order as paid and announces it once", async () => {
    const o = await onlineOrder();
    const w = signedWebhook({ orderId: o.paymobOrderId!, amount: o.total });
    expect((await send(w)).status).toBe(200);
    expect((await send(w)).status).toBe(200);
    expect((await orderNow(o.id)).paymentStatus).toBe("PAID");
    expect(await db.message.count({ where: { channel: "TELEGRAM", event: "paid" } })).toBe(1);
  });

  it("is refused when anything was changed after signing", async () => {
    const o = await onlineOrder();
    const w = signedWebhook({ orderId: o.paymobOrderId!, amount: o.total, success: false });
    expect((await send({ ...w, body: w.body.replace('"success":false', '"success":true') })).status).toBe(401);
    expect((await send({ ...w, url: w.url.replace(/hmac=.*/, "hmac=abc") })).status).toBe(401);
    expect((await send({ ...w, url: w.url.replace(/\?.*/, "") })).status).toBe(401);
    expect((await send({ ...w, body: "nonsense" })).status).toBe(400);
    expect((await orderNow(o.id)).paymentStatus).toBe("PENDING");
  });

  it("is refused when signed with another secret", async () => {
    const w = signedWebhook({ orderId: 1, amount: 1 });
    const fake = createHmac("sha512", "wrong").update("x").digest("hex");
    expect((await send({ ...w, url: w.url.replace(/hmac=.*/, `hmac=${fake}`) })).status).toBe(401);
  });
});

describe("the customer coming back from Paymob", () => {
  const back = (url: string) => GET(new NextRequest(url));

  it.each([[true, "PAID"], [false, "FAILED"]])("success=%s: goes to the order page, marked %s", async (success, status) => {
    const o = await onlineOrder({ locale: "ar" });
    const r = await back(signedReturnUrl({ orderId: o.paymobOrderId!, amount: o.total, success }));
    expect(r.status).toBe(303);
    expect(r.headers.get("location")).toBe(`http://localhost:3100/ar/order/${o.id}?placed=1`);
    expect((await orderNow(o.id)).paymentStatus).toBe(status);
  });

  it("can't be faked by editing the address", async () => {
    const o = await onlineOrder();
    const url = signedReturnUrl({ orderId: o.paymobOrderId!, amount: o.total, success: false });
    expect((await back(url.replace("success=false", "success=true"))).status).toBe(400);
    expect((await orderNow(o.id)).paymentStatus).toBe("PENDING");
  });

  it("an unknown order gives 404", async () => {
    expect((await back(signedReturnUrl({ orderId: 1, amount: 1 }))).status).toBe(404);
  });
});

it("LIVE Paymob keys are refused: this project never takes real money", async () => {
  vi.resetModules();
  vi.stubEnv("PAYMOB_SECRET_KEY", "egy_sk_live_123");
  const { createIntention } = await import("@/lib/paymob");
  await expect(createIntention({} as Parameters<typeof createIntention>[0])).rejects.toThrow("TEST keys");
  vi.unstubAllEnvs();
});
