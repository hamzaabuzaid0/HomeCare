// BROWSER: tell Sentry about a problem on a customer's screen. The library is downloaded only when something
// actually breaks, so it costs normal visitors nothing.
import { scrub } from "@/lib/scrub";

const DSN = process.env.NEXT_PUBLIC_SENTRY_DSN;
const MAX_PER_PAGE = 5; // one broken page must not send hundreds of reports

let loading: Promise<typeof import("@sentry/browser")> | undefined;
let sent = 0;

const sentry = () =>
  (loading ??= import("@sentry/browser").then((S) => {
    S.init({
      dsn: DSN,
      // Through our own server: the page may only talk to our own address (see the CSP in next.config.ts)
      tunnel: "/api/problem",
      environment: process.env.NEXT_PUBLIC_VERCEL_ENV || "development",
      release: process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA,
      dataCollection: { userInfo: false }, // don't store the visitor's internet address
      defaultIntegrations: false,
      beforeSend: (event) => scrub({ ...event, request: { url: location.href, headers: { "User-Agent": navigator.userAgent } } }),
    });
    return S;
  }));

export function reportProblem(error: unknown) {
  if (!DSN || !(error instanceof Error) || sent >= MAX_PER_PAGE) return;
  // Errors with a digest happened on the server, which has already reported them with more details
  if ("digest" in error && error.digest) return;
  // The visitor's own browser extensions break things too. Not our problem.
  if (/(chrome|moz|safari-web)-extension:/.test(error.stack ?? "")) return;
  sent++;
  sentry().then((S) => S.captureException(error), () => {}); // no connection: nothing we can do
}
