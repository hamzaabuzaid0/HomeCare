"use client";
// Sorting on the category page happens here, in the shopper's browser.
// Why: if the server sorted, it would have to build the page again for every visitor (it can't know
// "?sort=price-asc" ahead of time). The load test showed that makes category pages slow when many people shop.
// Now the server builds each category page ONCE (products in the normal order) and this file only reorders
// the cards that are already on the page. The address still changes (?sort=…), so a shared link keeps its order.
import { createContext, Fragment, useContext, useEffect, useState, type ReactNode } from "react";

export const SORTS = ["featured", "price-asc", "price-desc"] as const;
export type Sort = (typeof SORTS)[number];

function sortFromAddress(): Sort {
  const s = new URLSearchParams(window.location.search).get("sort");
  return SORTS.includes(s as Sort) ? (s as Sort) : "featured";
}

const SortContext = createContext<{ sort: Sort; choose: (s: Sort) => void }>({ sort: "featured", choose: () => {} });

/** Holds the chosen order. Starts as "featured" (what the server built), then reads the address. */
export function SortProvider({ children }: { children: ReactNode }) {
  const [sort, setSort] = useState<Sort>("featured");

  useEffect(() => {
    // Someone opened a link that already has ?sort=…, or pressed the browser's Back/Forward buttons.
    const read = () => setSort(sortFromAddress());
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, []);

  function choose(s: Sort) {
    const params = new URLSearchParams(window.location.search);
    if (s === "featured") params.delete("sort");
    else params.set("sort", s);
    const query = params.toString();
    window.history.pushState(null, "", query ? `?${query}` : window.location.pathname);
    setSort(s);
  }

  return <SortContext.Provider value={{ sort, choose }}>{children}</SortContext.Provider>;
}

/** The row of sort buttons. They are real links, so they still work if the page's scripts haven't loaded yet. */
export function SortNav({ label, labels, basePath }: { label: string; labels: Record<Sort, string>; basePath: string }) {
  const { sort, choose } = useContext(SortContext);
  return (
    <nav aria-label={label} className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-muted">{label}:</span>
      {SORTS.map((s) => (
        <a
          key={s}
          href={s === "featured" ? basePath : `${basePath}?sort=${s}`}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; // let "open in new tab" work
            e.preventDefault();
            choose(s);
          }}
          aria-current={s === sort ? "page" : undefined}
          className="inline-flex min-h-10 items-center rounded-full border border-line px-4 text-sm aria-[current=page]:border-primary-700 aria-[current=page]:bg-primary-50 aria-[current=page]:font-semibold aria-[current=page]:text-primary-800"
        >
          {labels[s]}
        </a>
      ))}
    </nav>
  );
}

/** The product cards, in the chosen order. The cards themselves were already built on the server. */
export function SortedCards({ items }: { items: { key: string; price: number; card: ReactNode }[] }) {
  const { sort } = useContext(SortContext);
  const sorted = [...items];
  if (sort === "price-asc") sorted.sort((a, b) => a.price - b.price);
  if (sort === "price-desc") sorted.sort((a, b) => b.price - a.price);
  return sorted.map((i) => <Fragment key={i.key}>{i.card}</Fragment>);
}
