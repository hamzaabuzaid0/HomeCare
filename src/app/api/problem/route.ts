// Error reports from customers' browsers come in here and are passed on to Sentry.
// Only reports for OUR Sentry project, and only small ones: this must not become a free mail service for strangers.
const DSN = process.env.NEXT_PUBLIC_SENTRY_DSN;
const MAX_BYTES = 100_000;

export async function POST(request: Request) {
  if (!DSN) return new Response(null, { status: 404 });
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES) return new Response(null, { status: 413 });
  const body = await request.text();
  if (body.length > MAX_BYTES) return new Response(null, { status: 413 });
  let dsn: unknown;
  try {
    dsn = (JSON.parse(body.slice(0, body.indexOf("\n"))) as { dsn?: unknown }).dsn;
  } catch {}
  if (dsn !== DSN) return new Response(null, { status: 400 });

  const { protocol, host, pathname, username } = new URL(DSN);
  // Nothing about the visitor is passed on: no address, no cookies, no headers
  const answer = await fetch(`${protocol}//${host}/api${pathname}/envelope/?sentry_key=${username}&sentry_version=7`, {
    method: "POST",
    headers: { "Content-Type": "application/x-sentry-envelope" },
    body,
    signal: AbortSignal.timeout(5000),
  }).catch(() => null);
  return new Response(null, { status: answer?.ok ? 200 : 502 });
}
