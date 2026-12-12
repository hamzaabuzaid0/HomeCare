// The visitor count may know which page was opened, but nothing about the person.
import { expect, it } from "vitest";
import { cleanVisit } from "@/lib/visits";

it.each([
  ["/ar", "/ar"],
  ["/en/p/baby-nasal-aspirator", "/en/p/baby-nasal-aspirator"],
  ["/en/search?q=Sara+01012345678", "/en/search"],
  ["/ar/order/cmabc123?placed=1", "/ar/order/[id]"],
  ["/ar/order/cmabc123/", "/ar/order/[id]"],
  ["/ar/checkout?name=Sara#phone", "/ar/checkout"],
  ["/ar?utm_source=instagram&fbclid=abc", "/ar?utm_source=instagram"],
  ["/en/administration", "/en/administration"],
  ["/en/admin", null],
  ["/ar/admin/customers?q=Sara", null],
])("%s → %s", (from, to) => expect(cleanVisit(`https://x.test${from}`)).toBe(to && `https://x.test${to}`));
