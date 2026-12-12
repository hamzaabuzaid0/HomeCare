// Loaded into the practice website before anything else. It catches every call to another server:
// known services go to the stand-in (outside-world.ts), everything else is refused.
/* eslint-disable @typescript-eslint/no-require-imports */
const dns = require("node:dns/promises");
const http = require("node:http");
const https = require("node:https");
const net = require("node:net");

const OUTSIDE = "http://127.0.0.1:3101";
const KNOWN = /^(accept\.paymob\.com|api\.resend\.com|api\.telegram\.org|.+\.public\.blob\.vercel-storage\.com)$/;
const isLocal = (host) => ["localhost", "127.0.0.1", "::1"].includes(host);

/** The stand-in's address for a known service; an error for anything unknown. */
function detour(url) {
  if (KNOWN.test(url.hostname)) return `${OUTSIDE}/to/${url.hostname}${url.pathname}${url.search}`;
  throw new Error(`The practice store tried to reach the internet: ${url.hostname}`);
}

// 1. fetch(): Paymob, email, Telegram
const realFetch = globalThis.fetch;
globalThis.fetch = async function practiceFetch(input, init) {
  const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url);
  return isLocal(url.hostname) ? realFetch(input, init) : realFetch(detour(url), init);
};

// 2. https.request(): Next.js downloads product photos this way, after looking up the address
https.request = (url, options, done) => http.request(detour(new URL(url)), { headers: options.headers, signal: options.signal }, done);
const realLookup = dns.lookup;
dns.lookup = async (host, options) => (KNOWN.test(host) ? [{ address: "8.8.8.8", family: 4 }] : realLookup(host, options)); // never contacted: see line above

// 3. The last lock: whatever way a program tries it, no connection may leave this computer
const realConnect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function practiceConnect(...args) {
  const first = Array.isArray(args[0]) ? args[0][0] : args[0];
  const host = typeof first === "object" && first ? (first.path ? "localhost" : (first.host ?? "localhost")) : typeof args[1] === "string" ? args[1] : "localhost";
  if (!isLocal(host)) {
    process.nextTick(() => this.destroy(new Error(`The practice store tried to connect to ${host}`)));
    return this;
  }
  return realConnect.apply(this, args);
};

// The database address is checked here too: this file runs inside the website process itself.
for (const name of ["DATABASE_URL", "DATABASE_URL_POOLED"]) {
  if (!/@127\.0\.0\.1:\d+\/practice_/.test(process.env[name] ?? "")) {
    console.error(`STOPPED: ${name} is not the practice database.`);
    process.exit(1);
  }
}
