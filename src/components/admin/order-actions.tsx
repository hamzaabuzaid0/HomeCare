"use client";
// Buttons for the next steps of an order. Which buttons appear is decided on the server (nextSteps);
// the server checks again when one is clicked, so a hidden button is never the only protection.
import { useState, useTransition } from "react";
import type { OrderStatus } from "@/generated/prisma/enums";
import type { Dictionary } from "@/i18n";
import { changeOrderStatus, markCashCollected, markOrderRefunded, type ActionResult } from "@/app/[lang]/admin/(panel)/orders/actions";
import { Alert, buttonClass, inputClass, secondaryButtonClass } from "@/components/admin/ui";

type Labels = Dictionary["admin"]["order"];
const RESTOCKING: OrderStatus[] = ["CANCELLED", "RETURNED"];

export function OrderActions(props: { orderId: string; status: OrderStatus; steps: OrderStatus[]; canCollectCash: boolean; t: Labels }) {
  const { orderId, status, steps, t } = props;
  const [pending, startTransition] = useTransition();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const show = (r: ActionResult) => {
    if (r.ok) return setReason("");
    setError(r.error === "conflict" ? t.conflict : r.error === "reason" ? t.reasonMissing : t.conflict);
  };

  function go(to: OrderStatus) {
    setError(null);
    if (RESTOCKING.includes(to)) {
      if (!reason.trim()) return setError(t.reasonMissing);
      if (!window.confirm(t.confirmRestock)) return;
    }
    startTransition(async () => show(await changeOrderStatus({ orderId, from: status, to, note: reason.trim() || undefined })));
  }

  if (steps.length === 0 && !props.canCollectCash) return <p className="text-sm text-muted">{t.closed}</p>;

  const forward = steps.filter((s) => !RESTOCKING.includes(s));
  const back = steps.filter((s) => RESTOCKING.includes(s));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {forward.map((s) => (
          <button key={s} className={buttonClass} disabled={pending} onClick={() => go(s)}>
            {t.to[s]}
          </button>
        ))}
        {props.canCollectCash && (
          <button
            className={buttonClass}
            disabled={pending}
            onClick={() => startTransition(async () => show(await markCashCollected(orderId)))}
          >
            {t.collectCash}
          </button>
        )}
      </div>
      {back.length > 0 && (
        <div className="flex flex-col gap-2 border-t border-line pt-3">
          <label className="flex flex-col gap-1 text-sm font-semibold">
            {t.reason}
            <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder={t.reasonPlaceholder} className={inputClass} />
          </label>
          <div className="flex flex-wrap gap-2">
            {back.map((s) => (
              <button key={s} className={secondaryButtonClass.replace("text-ink", "text-danger")} disabled={pending} onClick={() => go(s)}>
                {t.to[s]}
              </button>
            ))}
          </div>
        </div>
      )}
      {error && <Alert>{error}</Alert>}
    </div>
  );
}

/** Shown while a cancelled/returned order still holds the customer's money. */
export function RefundButton({ orderId, label, confirmText }: { orderId: string; label: string; confirmText: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      className={`${secondaryButtonClass} self-start`}
      disabled={pending}
      onClick={() => {
        if (window.confirm(confirmText)) startTransition(async () => void (await markOrderRefunded(orderId)));
      }}
    >
      {label}
    </button>
  );
}
