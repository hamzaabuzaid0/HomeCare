// Pretends to be Paymob: builds payment results with a correct signature (made with the practice secret).
import { createHmac } from "node:crypto";
import { SITE_URL } from "./settings";

type Payment = { orderId: number; amount: number; success?: boolean };

const transaction = ({ orderId, amount, success = true }: Payment) => ({
  amount_cents: amount,
  created_at: "2026-12-12T10:00:00",
  currency: "EGP",
  error_occured: false,
  has_parent_transaction: false,
  id: 9000 + orderId,
  integration_id: 111,
  is_3d_secure: true,
  is_auth: false,
  is_capture: false,
  is_refunded: false,
  is_standalone_payment: true,
  is_voided: false,
  order: { id: orderId },
  owner: 1,
  pending: false,
  source_data: { pan: "2346", sub_type: "MasterCard", type: "card" },
  success,
});

/** Paymob's recipe: 20 values glued together in this exact order, then scrambled with the secret. */
function sign(t: ReturnType<typeof transaction>) {
  const message = [
    t.amount_cents, t.created_at, t.currency, t.error_occured, t.has_parent_transaction, t.id, t.integration_id,
    t.is_3d_secure, t.is_auth, t.is_capture, t.is_refunded, t.is_standalone_payment, t.is_voided, t.order.id,
    t.owner, t.pending, t.source_data.pan, t.source_data.sub_type, t.source_data.type, t.success,
  ].join("");
  return createHmac("sha512", "practice-hmac").update(message).digest("hex");
}

/** What Paymob's server sends to our server. */
export function signedWebhook(p: Payment) {
  const t = transaction(p);
  return { url: `${SITE_URL}/api/paymob/webhook?hmac=${sign(t)}`, body: JSON.stringify({ type: "TRANSACTION", obj: t }) };
}

/** The address Paymob sends the customer's browser to after paying. */
export function signedReturnUrl(p: Payment) {
  const { order, source_data, ...simple } = transaction(p);
  const q = new URLSearchParams(Object.entries(simple).map(([k, v]) => [k, String(v)]));
  q.set("order", String(order.id));
  for (const [k, v] of Object.entries(source_data)) q.set(`source_data.${k}`, v);
  q.set("hmac", sign(transaction(p)));
  return `${SITE_URL}/api/paymob/return?${q}`;
}
