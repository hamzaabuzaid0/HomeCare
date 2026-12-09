// /robots.txt: instructions for search-engine robots.
// Until launch (SITE_INDEXABLE=true) we ask them to stay away from the whole demo store.
import type { MetadataRoute } from "next";
import { allowIndexing, siteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  if (!allowIndexing) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/ar/cart", "/en/cart", "/ar/search", "/en/search", "/ar/styleguide", "/en/styleguide"] },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
