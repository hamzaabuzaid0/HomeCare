// POST /api/paymob/webhook?hmac=…
// Paymob's server calls this directly with the transaction result ("transaction processed callback").
// This is the most reliable signal (it arrives even if the customer closes the browser),
// but Paymob can only reach it once the site is online with a public address (Phase 11).
import { revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { applyPaymentResult } from "@/lib/orders";
import { notifyOrder } from "@/lib/notify";
import { verifyHmac } from "@/lib/paymob";

/** Read "order.id" or "source_data.pan" from a nested object */
function pick(obj: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((value, key) => (value && typeof value === "object" ? (value as Record<string, unknown>)[key] : undefined), obj);
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as { type?: string; obj?: Record<string, unknown> } | null;
  const obj = body?.obj;
  if (!obj) return new NextResponse("Bad request", { status: 400 });

  if (!verifyHmac((field) => pick(obj, field), request.nextUrl.searchParams.get("hmac"))) {
    return new NextResponse("Invalid signature", { status: 401 });
  }

  const order = await applyPaymentResult({
    paymobOrderId: Number(pick(obj, "order.id")),
    success: pick(obj, "success") === true,
    pending: pick(obj, "pending") === true,
    transactionId: String(pick(obj, "id") ?? ""),
    amount: Number(pick(obj, "amount_cents")),
    currency: String(pick(obj, "currency") ?? ""),
  });
  // Paid: confirmation email + owner alert (the return page may report the same payment: deduplicated)
  if (order?.paymentStatus === "PAID") await notifyOrder(order.id, "paid", { alertOwner: true });
  revalidateTag("products", { expire: 0 });

  // Always answer 200 quickly once verified, or Paymob keeps retrying
  return NextResponse.json({ received: true });
}
