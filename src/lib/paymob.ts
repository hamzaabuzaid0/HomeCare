// Paymob (Egypt) online payments: TEST MODE only in this project.
// Docs: https://developers.paymob.com/paymob-docs/intention-apis/create-intention.md
//
// The flow:
//   1. We create the order in our database (stock is held), then ask Paymob for a payment "intention".
//   2. The customer is sent to Paymob's own secure page (we never see card numbers).
//   3. Paymob tells us the result, signed with HMAC so nobody can fake "payment succeeded":
//      - by redirecting the customer back to us (works on localhost), and
//      - by calling our webhook server-to-server (works once the site is online, Phase 11).
import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

const API = "https://accept.paymob.com/v1/intention/";
const CHECKOUT = "https://eg.checkout.paymob.com/";

const config = {
  secretKey: process.env.PAYMOB_SECRET_KEY ?? "",
  publicKey: process.env.PAYMOB_PUBLIC_KEY ?? "",
  hmacSecret: process.env.PAYMOB_HMAC_SECRET ?? "",
  // Comma-separated test integration IDs, e.g. "1234567,1234568" (card, wallet)
  integrationIds: (process.env.PAYMOB_INTEGRATION_IDS ?? "")
    .split(",")
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n > 0),
};

/** True only when every Paymob setting is filled in. The checkout hides card payment otherwise. */
export function paymobConfigured(): boolean {
  return Boolean(config.secretKey && config.publicKey && config.hmacSecret && config.integrationIds.length);
}

/** Safety net: refuse to run with LIVE keys, since this is a learning project. */
function assertTestMode() {
  // Egypt keys look like egy_sk_test_… / egy_pk_test_… (older accounts: sk_test_… / pk_test_…)
  if (!/^(egy_)?sk_test_/.test(config.secretKey) || !/^(egy_)?pk_test_/.test(config.publicKey)) {
    throw new Error("Paymob keys must be TEST keys (…sk_test_… / …pk_test_…). Live payments are disabled in this project.");
  }
}

type IntentionInput = {
  orderId: string;
  amount: number; // piasters (= Paymob "cents")
  items: { name: string; amount: number; quantity: number }[]; // amount = unit price in piasters
  customer: { name: string; phone: string; email?: string | null; city: string; state: string; street: string };
  notificationUrl: string;
  redirectionUrl: string;
};

/** Ask Paymob to prepare a payment. Returns the page to send the customer to, and Paymob's order id. */
export async function createIntention(input: IntentionInput): Promise<{ checkoutUrl: string; paymobOrderId: number }> {
  assertTestMode();
  const [firstName, ...rest] = input.customer.name.trim().split(/\s+/);
  const phone = input.customer.phone.replace(/^0/, "+20"); // 010… → +2010…

  const response = await fetch(API, {
    method: "POST",
    headers: { Authorization: `Token ${config.secretKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      amount: input.amount,
      currency: "EGP",
      payment_methods: config.integrationIds,
      items: input.items.map((i) => ({ name: i.name.slice(0, 50), amount: i.amount, quantity: i.quantity })),
      billing_data: {
        first_name: firstName.slice(0, 50),
        last_name: (rest.join(" ") || firstName).slice(0, 50),
        email: input.customer.email || "customer@homecare.test", // Paymob requires an email
        phone_number: phone,
        city: input.customer.city,
        state: input.customer.state,
        street: input.customer.street,
        country: "EG",
        apartment: "NA",
        floor: "NA",
        building: "NA",
      },
      special_reference: input.orderId,
      expiration: 3600, // the payment page stays valid for one hour
      notification_url: input.notificationUrl,
      redirection_url: input.redirectionUrl,
    }),
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    // Log Paymob's answer on the server (never shown to customers)
    console.error("Paymob intention failed", response.status, await response.text().catch(() => ""));
    throw new Error("PAYMOB_INTENTION_FAILED");
  }
  const data = (await response.json()) as { client_secret: string; intention_order_id: number };
  const url = new URL(CHECKOUT);
  url.searchParams.set("publicKey", config.publicKey);
  url.searchParams.set("clientSecret", data.client_secret);
  return { checkoutUrl: url.toString(), paymobOrderId: data.intention_order_id };
}

/**
 * Check Paymob's HMAC signature. Paymob concatenates 20 transaction fields in a fixed order and
 * signs them with our secret (SHA-512). If we get the same result, the message really came from Paymob
 * and nobody changed "success=false" into "success=true" on the way.
 * `get(field)` reads a field by its POST name (e.g. "order.id", "source_data.pan").
 */
export function verifyHmac(get: (field: string) => unknown, received: string | null): boolean {
  if (!config.hmacSecret || !received) return false;
  const fields = [
    "amount_cents", "created_at", "currency", "error_occured", "has_parent_transaction", "id", "integration_id",
    "is_3d_secure", "is_auth", "is_capture", "is_refunded", "is_standalone_payment", "is_voided", "order.id",
    "owner", "pending", "source_data.pan", "source_data.sub_type", "source_data.type", "success",
  ];
  const message = fields.map((f) => String(get(f) ?? "")).join("");
  const expected = createHmac("sha512", config.hmacSecret).update(message).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(received.toLowerCase());
  // timingSafeEqual: compares without leaking timing hints an attacker could measure
  return a.length === b.length && timingSafeEqual(a, b);
}
