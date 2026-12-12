import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";
const PHOTOS = "https://*.public.blob.vercel-storage.com";

// Content Security Policy: a list we hand to the browser saying what this site is allowed to load.
// Anything not on the list is blocked, even if an attacker manages to sneak it into a page.
const csp = [
  "default-src 'self'", // everything not mentioned below: only from our own address
  // 'unsafe-inline': Next.js puts small scripts inside its pre-built pages. The strict alternative
  // (a secret number per visit) would force every page to be rebuilt per visitor: slower for everyone.
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${PHOTOS}`,
  "font-src 'self'",
  "connect-src 'self'", // page scripts may only talk to our own server: stolen data has nowhere to go
  "object-src 'none'", // no Flash-style plugins
  "base-uri 'self'",
  "form-action 'self'", // forms can't be redirected to another site
  "frame-ancestors 'none'", // nobody may show our site inside a frame ("clickjacking")
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" }, // the same frame rule, for old browsers
  { key: "X-Content-Type-Options", value: "nosniff" }, // never guess a file's type (a "photo" can't run as a script)
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }, // other sites don't see which page you came from
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" }, // we use none of these
];

const nextConfig: NextConfig = {
  // The practice store (tests/) is built in its own folder, so it never mixes with the normal one
  distDir: process.env.NEXT_DIST_DIR || ".next",
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false, // don't advertise what we're built with
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
  // Product photos uploaded in the admin live in Vercel Blob; only that address may be shown/optimised
  images: {
    // AVIF: the same photo, noticeably fewer KB. Browsers that don't know it still get WebP.
    formats: ["image/avif", "image/webp"],
    // Keep a resized photo for 31 days (normally 4 hours): fewer visitors have to wait for a fresh one.
    // A changed photo must therefore get a new file name (photos uploaded in the admin always do).
    minimumCacheTTL: 60 * 60 * 24 * 31,
    remotePatterns: [{ protocol: "https", hostname: "*.public.blob.vercel-storage.com", pathname: "/products/**" }],
  },
  experimental: {
    // Photos are shrunk in the browser first (≈200–500 KB each); 6 of them fit comfortably
    serverActions: { bodySizeLimit: "4mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
