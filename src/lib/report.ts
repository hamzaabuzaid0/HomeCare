// SERVER: tell Sentry that something went wrong, so we hear about it before a customer complains.
// Without NEXT_PUBLIC_SENTRY_DSN (on the laptop, for example) it only writes to the log, as before.
import "server-only";
import { after } from "next/server";
import { scrub } from "@/lib/scrub";

const DSN = process.env.NEXT_PUBLIC_SENTRY_DSN; // an address to send reports TO. It can't read anything, so it's not a secret.

let loading: Promise<typeof import("@sentry/node")> | undefined;
/** Loaded on the first problem only: a healthy store doesn't start slower because of it. */
const sentry = () =>
  (loading ??= import("@sentry/node").then((S) => {
    S.init({
      dsn: DSN,
      environment: process.env.VERCEL_ENV || "development",
      release: process.env.VERCEL_GIT_COMMIT_SHA, // which version of the store had the problem
      dataCollection: { userInfo: false }, // don't store the visitor's internet address
      defaultIntegrations: false, // only what we hand over ourselves, no automatic collecting
      beforeSend: scrub,
    });
    return S;
  }));

/** Sends one report and waits until it has left. Never throws: the alarm may not cause a second problem. */
export async function send(error: unknown, tags: Record<string, string> = {}) {
  if (!DSN) return;
  try {
    const S = await sentry();
    S.captureException(error, { tags });
    await S.flush(3000);
  } catch (e) {
    console.error("Could not send the error report", e);
  }
}

/** For errors we handle ourselves (the customer sees a friendly message), but still want to know about. */
export function report(what: string, error: unknown) {
  console.error(what, error);
  if (!DSN) return;
  const job = () => send(error instanceof Error ? error : new Error(what), { what });
  try {
    after(job); // after the answer is sent, so the customer doesn't wait for it
  } catch {
    void job(); // not inside a request
  }
}
