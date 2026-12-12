// A tiny stand-in for every outside service the store talks to: Paymob, email (Resend), Telegram
// and photo storage (Vercel Blob). It answers like the real ones and remembers what it was asked,
// so a test can check "was the email sent?" without anything leaving this computer.
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { OUTSIDE_PORT } from "./settings";

export type Call = { host: string; path: string; body: unknown };

const PHOTO_HOST = "practice.public.blob.vercel-storage.com";
let calls: Call[] = [];
let broken: string[] = []; // services that currently answer with an error
let nextPaymobOrder = 100_000;
const photos = new Map<string, { type: string; bytes: Buffer }>();

async function read(req: IncomingMessage) {
  const parts: Buffer[] = [];
  for await (const part of req) parts.push(part as Buffer);
  return Buffer.concat(parts);
}

const json = (res: ServerResponse, status: number, body: unknown) =>
  res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));

async function answer(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url ?? "/", "http://x");
  const bytes = await read(req);

  // For the tests themselves: look at the calls, break a service, start again
  if (url.pathname === "/control") {
    if (req.method === "GET") return json(res, 200, calls);
    const order = JSON.parse(bytes.toString() || "{}") as { broken?: string[] };
    calls = [];
    broken = order.broken ?? [];
    return json(res, 200, {});
  }

  // Photo storage: save an upload, delete photos
  if (url.pathname.startsWith("/blob-api")) {
    calls.push({ host: "blob", path: `${req.method} ${url.search}`, body: null });
    if (broken.includes("blob")) return json(res, 400, { error: { code: "bad_request", message: "storage is down" } });
    if (req.method === "PUT") {
      const name = url.searchParams.get("pathname") ?? "photo";
      const path = name.replace(/(\.\w+)$/, `-${Math.random().toString(36).slice(2, 10)}$1`);
      const type = String(req.headers["x-content-type"] ?? "image/webp");
      photos.set(`/${path}`, { type, bytes });
      const address = `https://${PHOTO_HOST}/${path}`;
      return json(res, 200, { url: address, downloadUrl: `${address}?download=1`, pathname: path, contentType: type, contentDisposition: "inline", etag: "x" });
    }
    return json(res, 200, {});
  }

  // Error reports (Sentry): several lines of JSON
  if (url.pathname === "/api/1/envelope/") {
    calls.push({ host: "sentry", path: url.pathname, body: bytes.toString() });
    return json(res, 200, {});
  }

  // Everything else arrives as /to/<host>/<path> (see no-internet.cjs)
  const [, host, path] = /^\/to\/([^/]+)(.*)$/.exec(url.pathname) ?? [];
  if (!host) return json(res, 404, {});
  if (host === PHOTO_HOST) {
    const photo = photos.get(path);
    return photo ? res.writeHead(200, { "content-type": photo.type }).end(photo.bytes) : json(res, 404, {});
  }
  calls.push({ host, path, body: bytes.length ? JSON.parse(bytes.toString()) : null });
  if (broken.includes(host)) return json(res, 500, { message: "practice failure", description: "practice failure" });
  if (host === "accept.paymob.com") return json(res, 201, { client_secret: `secret_${nextPaymobOrder}`, intention_order_id: nextPaymobOrder++ });
  if (host === "api.resend.com") return json(res, 200, { id: "practice-email" });
  if (host === "api.telegram.org") return json(res, 200, { ok: true });
  return json(res, 404, {});
}

export function startOutsideWorld() {
  const server = createServer((req, res) => {
    answer(req, res).catch((e) => json(res, 500, { message: String(e) }));
  });
  return new Promise<{ stop: () => void }>((resolve, reject) => {
    server.once("error", reject);
    server.listen(OUTSIDE_PORT, "127.0.0.1", () => resolve({ stop: () => server.close() }));
  });
}
