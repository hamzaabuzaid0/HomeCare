// Site-wide settings that come from environment variables (.env.local now, Vercel settings later).
// NEXT_PUBLIC_ variables are safe to show in the browser: never put secrets in them.

/** The public address of the site, used for links in WhatsApp messages, SEO and the sitemap. */
// Trial versions use their own address, so a trial payment comes back to the trial and not to the real store.
// Otherwise, in order of preference: an address we set ourselves (e.g. the real domain later) → the address Vercel
// gives the project automatically (VERCEL_PROJECT_PRODUCTION_URL, without "https://") → this laptop.
export const siteUrl = (
  (process.env.VERCEL_ENV === "preview" && process.env.VERCEL_BRANCH_URL ? `https://${process.env.VERCEL_BRANCH_URL}` : "") ||
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "") ||
  "http://localhost:3000"
).replace(/\/$/, "");

/**
 * The store's WhatsApp number in international format without "+" (e.g. 201001234567).
 * Empty = no number yet: the button then opens WhatsApp's "share with…" screen instead of a chat.
 */
export const whatsappNumber = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "").replace(/\D/g, "");

export function whatsappLink(message: string): string {
  return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
}

/** Search engines may index the site only when this is "true" (at launch). Until then: hidden. */
export const allowIndexing = process.env.SITE_INDEXABLE === "true";
