// /sitemap.xml: the list of every page, so search engines can find them all (both languages).
import type { MetadataRoute } from "next";
import { getActiveProducts, getCategories } from "@/lib/catalog";
import { siteUrl } from "@/lib/site";
import { INFO_PAGES } from "@/content/info-pages";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, categories] = await Promise.all([getActiveProducts(), getCategories()]);

  // Each page exists twice (/ar/... and /en/...): list both and tell Google they're translations of each other
  const entry = (path: string, extra: Partial<MetadataRoute.Sitemap[number]> = {}) => ({
    url: `${siteUrl}/ar${path}`,
    alternates: { languages: { ar: `${siteUrl}/ar${path}`, en: `${siteUrl}/en${path}` } },
    ...extra,
  });

  return [
    entry("", { priority: 1 }),
    entry("/delivery", { priority: 0.3 }),
    ...INFO_PAGES.map((p) => entry(`/${p}`, { priority: 0.2 })),
    ...categories.map((c) => entry(`/c/${c.slug}`, { priority: 0.7 })),
    ...products.map((p) => entry(`/p/${p.slug}`, { lastModified: p.updatedAt, priority: 0.8 })),
  ];
}
