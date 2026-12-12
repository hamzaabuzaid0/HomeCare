// What Vercel's visitor count may know about a page view. Not the customer's private things.

/** The address to count, without anything private. null = don't count this page at all. */
export function cleanVisit(address: string): string | null {
  const url = new URL(address);
  if (/^\/(ar|en)\/admin(\/|$)/.test(url.pathname)) return null; // our own work isn't a visit
  // Whoever has an order link can open the order, so the number in it stays with us
  url.pathname = url.pathname.replace(/^(\/(?:ar|en)\/order)\/.+/, "$1/[id]");
  // Keep only where an advert or post sent them from (utm_…). Everything else goes, like words typed in the search.
  for (const key of [...url.searchParams.keys()]) if (!key.startsWith("utm_")) url.searchParams.delete(key);
  url.hash = "";
  return decodeURI(url.toString());
}
