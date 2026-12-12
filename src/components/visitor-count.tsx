"use client"; // Counts visits with Vercel Web Analytics: no cookies, so no cookie banner needed.

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";
import { cleanVisit } from "@/lib/visits";

const beforeSend = (event: BeforeSendEvent) => {
  const url = cleanVisit(event.url);
  return url ? { ...event, url } : null;
};

/** Only on Vercel (Vercel fills in NEXT_PUBLIC_VERCEL_ENV itself). On the laptop there is nobody to count. */
export function VisitorCount() {
  return process.env.NEXT_PUBLIC_VERCEL_ENV ? <Analytics beforeSend={beforeSend} mode="production" /> : null;
}
