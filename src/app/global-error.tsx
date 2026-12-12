"use client"; // the very last safety net: even the outer frame crashed, so no styles, fonts or language are available

import { useEffect } from "react";
import { reportProblem } from "@/lib/report-client";

export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => reportProblem(error), [error]);
  return (
    <html lang="ar" dir="rtl">
      <body style={{ fontFamily: "system-ui, sans-serif", textAlign: "center", padding: "15vh 1rem", lineHeight: 1.8 }}>
        <title>HomeCare</title>
        <h1 style={{ fontSize: "1.5rem" }}>حصلت مشكلة عندنا. جرّب تاني بعد لحظات.</h1>
        <p lang="en" dir="ltr">Something went wrong on our side. Please try again in a moment.</p>
        <button type="button" onClick={() => retry()} style={{ fontSize: "1rem", padding: ".75rem 1.5rem", cursor: "pointer" }}>
          جرّب تاني · Try again
        </button>
      </body>
    </html>
  );
}
