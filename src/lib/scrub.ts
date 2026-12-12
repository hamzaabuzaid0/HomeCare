// Error reports go to another company (Sentry), so they must never contain anything about a customer.
// Every report passes through scrub() first. We don't list what to REMOVE (it's easy to forget something):
// we build a new report from the few things we want to KEEP, and clean the texts in those.

const MAX = 1000;

/** Emails and long numbers (phones, cards, also in Arabic digits) become placeholders. */
export function scrubText(text: string) {
  return text
    .slice(0, MAX)
    .replace(/[^\s@"'<>()]+@[^\s@"'<>()]+\.[^\s@"'<>()]+/g, "[email]")
    .replace(/\+?[\d٠-٩۰-۹](?:[\s().-]?[\d٠-٩۰-۹]){6,}/g, "[number]")
    .replace(/\/order\/[^/?#\s"']+/g, "/order/[id]"); // whoever has this link can open the order
}

/** Only the path: what comes after ? can hold a search for a customer's name. */
export const scrubUrl = (url: string) => scrubText(url.split(/[?#]/)[0]);

/** The database library explains its errors by printing the data it was given. Keep only the final line: the reason. */
function scrubMessage(type: string | undefined, value: string) {
  if (!type?.startsWith("PrismaClient")) return scrubText(value);
  return scrubText(value.trim().split("\n").at(-1) ?? "");
}

type Frame = { filename?: string; function?: string; module?: string; lineno?: number; colno?: number; in_app?: boolean };
type Thrown = { type?: string; value?: string; mechanism?: unknown; stacktrace?: { frames?: Frame[] } };
type Report = {
  message?: string;
  exception?: { values?: Thrown[] };
  request?: { url?: string; headers?: Record<string, string> };
  tags?: Record<string, unknown>;
};

/** T = Sentry's own event type, for the server or the browser. */
export function scrub<T extends Report>(event: T): T {
  const e = event as T & Record<string, unknown>;
  const keep: Record<string, unknown> = {};
  // Technical facts about the report itself
  for (const key of ["type", "event_id", "timestamp", "platform", "level", "environment", "release", "fingerprint", "debug_meta"]) {
    if (e[key] !== undefined) keep[key] = e[key];
  }
  if (e.message) keep.message = scrubText(e.message);
  if (e.exception?.values) {
    keep.exception = {
      values: e.exception.values.map((x) => ({
        type: x.type,
        value: scrubMessage(x.type, x.value ?? ""),
        mechanism: x.mechanism,
        stacktrace: x.stacktrace && {
          frames: x.stacktrace.frames?.map(({ filename, function: fn, module, lineno, colno, in_app }) => ({
            filename: filename && scrubUrl(filename), function: fn, module, lineno, colno, in_app,
          })),
        },
      })),
    };
  }
  const browser = e.request?.headers?.["User-Agent"];
  if (e.request?.url) keep.request = { url: scrubUrl(e.request.url), ...(browser ? { headers: { "User-Agent": browser.slice(0, 300) } } : {}) };
  if (e.tags) keep.tags = Object.fromEntries(Object.entries(e.tags).map(([k, v]) => [k, scrubText(String(v))]));
  // "never": Sentry must not work out the visitor's internet address and store it (the browser also needs dataCollection, see report-client.ts)
  keep.sdk = { settings: { infer_ip: "never" } };
  return keep as T;
}
