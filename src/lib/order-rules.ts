// The order workflow: which status may follow which (a "state machine").
// Pure rules with no database, so both the server (which ENFORCES them) and the admin screen
// (which only shows the matching buttons) use the same truth.
//
//   NEW ──► CONFIRMED ──► SHIPPED ──► DELIVERED
//    │          │            │            │
//    └──────────┴─► CANCELLED └─► RETURNED ◄┘      (CANCELLED and RETURNED put the items back in stock)
import type { OrderStatus, PaymentMethod, PaymentStatus } from "@/generated/prisma/enums";

const NEXT: Record<OrderStatus, OrderStatus[]> = {
  NEW: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED", "RETURNED"], // RETURNED here = delivery failed, parcel came back
  DELIVERED: ["RETURNED"],
  CANCELLED: [],
  RETURNED: [],
};

/** Statuses that send the items back into stock. */
export const RESTOCKING: OrderStatus[] = ["CANCELLED", "RETURNED"];

type OrderLike = { status: OrderStatus; paymentMethod: PaymentMethod; paymentStatus: PaymentStatus };

/** The steps an admin may take next for this order. */
export function nextSteps(order: OrderLike): OrderStatus[] {
  return NEXT[order.status].filter((to) => {
    // An online order can't be confirmed until Paymob says it's paid (a pending one expires by itself).
    if (to === "CONFIRMED" && order.paymentMethod === "ONLINE" && order.paymentStatus !== "PAID") return false;
    return true;
  });
}

export function canMoveTo(order: OrderLike, to: OrderStatus): boolean {
  return nextSteps(order).includes(to);
}

/** Cash on delivery: once delivered, the admin records that the courier handed over the cash. */
export function canCollectCash(order: OrderLike): boolean {
  return order.paymentMethod === "COD" && order.status === "DELIVERED" && order.paymentStatus === "PENDING";
}

/** Money was received but the order was cancelled/returned: the customer must get it back. */
export function needsRefund(o: { status: OrderStatus; paymentStatus: string }) {
  return o.paymentStatus === "PAID" && RESTOCKING.includes(o.status);
}
