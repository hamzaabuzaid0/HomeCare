"use client";
import { useTransition } from "react";
import { prepareWhatsapp, retryMessage } from "@/app/[lang]/admin/(panel)/messages/actions";
import type { CustomerEvent } from "@/lib/message-templates";
import { buttonClass, secondaryButtonClass } from "@/components/admin/ui";

export function RetryButton({ id, label }: { id: string; label: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button className={`${secondaryButtonClass} min-h-9 text-sm`} disabled={pending} onClick={() => startTransition(() => retryMessage(id))}>
      {label}
    </button>
  );
}

export function WhatsappButton({ orderId, event, label }: { orderId: string; event: CustomerEvent; label: string }) {
  const [pending, startTransition] = useTransition();
  function send() {
    // Open the tab NOW (inside the click), then fill in the address: browsers block pop-ups opened later
    const tab = window.open("about:blank", "_blank");
    startTransition(async () => {
      const url = await prepareWhatsapp(orderId, event);
      if (!url) tab?.close();
      else if (tab) tab.location.href = url;
      else window.location.href = url; // pop-up blocked: open WhatsApp in this tab instead
    });
  }
  return (
    <button className={`${buttonClass} self-start bg-[#1f8f4e] hover:bg-[#18743f]`} disabled={pending} onClick={send}>
      {label}
    </button>
  );
}
