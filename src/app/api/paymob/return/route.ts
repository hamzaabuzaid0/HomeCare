// GET /api/paymob/return?success=true&order=…&hmac=…
// Where Paymob sends the customer's browser after paying. The result is in the address,
// signed with HMAC, so we verify it before believing it. Works on localhost, unlike the webhook.
import { revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { applyPaymentResult } from "@/lib/orders";
import { notifyOrder } from "@/lib/notify";
import { verifyHmac } from "@/lib/paymob";
import { siteUrl } from "@/lib/site";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  // In this GET version, Paymob names two fields differently than in the webhook
  const getField = (field: string) => q.get(field === "order.id" ? "order" : field);

  if (!verifyHmac(getField, q.get("hmac"))) {
    return new NextResponse("Invalid signature", { status: 400 });
  }

  const order = await applyPaymentResult({
    paymobOrderId: Number(q.get("order")),
    success: q.get("success") === "true",
    pending: q.get("pending") === "true",
    transactionId: q.get("id") ?? "",
    amount: Number(q.get("amount_cents")),
    currency: q.get("currency") ?? "",
  });
  if (!order) return new NextResponse("Order not found", { status: 404 });
  if (order.paymentStatus === "PAID") await notifyOrder(order.id, "paid", { alertOwner: true });

  revalidateTag("products", { expire: 0 }); // stock may have been put back after a failed payment
  return NextResponse.redirect(`${siteUrl}/${order.locale}/order/${order.id}?placed=1`, 303);
}
