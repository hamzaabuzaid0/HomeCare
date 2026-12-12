// Error reports leave our store, so nothing about a customer may be in them.
import { describe, expect, it } from "vitest";
import { scrub, scrubText, scrubUrl } from "@/lib/scrub";

describe("texts", () => {
  it.each([
    ["mail to sara.ali+shop@gmail.com failed", "mail to [email] failed"],
    ["phone 01012345678", "phone [number]"],
    ["phone +20 101 234 5678.", "phone [number]."],
    ["phone ٠١٠١٢٣٤٥٦٧٨", "phone [number]"],
    ["card 4111-1111-1111-1111", "card [number]"],
    ["open /ar/order/cmabc123?x=1", "open /ar/order/[id]?x=1"],
    ["got 95500 EGP, code 500, 3 pieces", "got 95500 EGP, code 500, 3 pieces"], // useful numbers stay
  ])("%s", (from, to) => expect(scrubText(from)).toBe(to));

  it("addresses lose everything after the ?", () => {
    expect(scrubUrl("https://x.test/en/admin/orders?q=Sara")).toBe("https://x.test/en/admin/orders");
  });
});

describe("a whole report", () => {
  const secret = "Sara";
  const report = {
    event_id: "1", level: "error", message: "problem 01012345678",
    exception: {
      values: [
        { type: "PrismaClientValidationError", value: `\nInvalid create() invocation:\n{\n  customerName: "${secret}",\n}\n\nArgument \`area\` is missing.`,
          stacktrace: { frames: [{ filename: "app:///page.js", function: "save", lineno: 3, vars: { name: secret }, context_line: secret }] } },
        { type: "TypeError", value: "x is undefined" },
      ],
    },
    request: { url: "https://x.test/ar/checkout?name=Sara", data: secret, cookies: { a: secret }, query_string: secret, headers: { Cookie: secret, "X-Forwarded-For": "1.2.3.4", "User-Agent": "Phone" } },
    user: { ip_address: "1.2.3.4", username: secret },
    breadcrumbs: [{ message: secret }], extra: { a: secret }, contexts: { form: { a: secret } }, server_name: secret,
    somethingSentryAddsNextYear: secret,
    tags: { route: "/[lang]/checkout", what: "01012345678" },
  };
  const clean = scrub(structuredClone(report));

  it("nothing personal is left, wherever it was hiding", () => {
    expect(JSON.stringify(clean)).not.toMatch(/Sara|1\.2\.3\.4|01012345678/);
  });
  it("what we need to fix the problem is still there", () => {
    expect(clean.exception.values[0]).toMatchObject({ value: "Argument `area` is missing.", stacktrace: { frames: [{ function: "save", lineno: 3 }] } });
    expect(clean.exception.values[1].value).toBe("x is undefined");
    expect(clean.request).toEqual({ url: "https://x.test/ar/checkout", headers: { "User-Agent": "Phone" } });
    expect(clean.tags.route).toBe("/[lang]/checkout");
  });
  it("Sentry is told not to store the visitor's address", () => {
    expect(clean).toMatchObject({ sdk: { settings: { infer_ip: "never" } } });
  });
});
