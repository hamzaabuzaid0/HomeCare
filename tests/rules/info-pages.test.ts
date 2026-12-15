// The information pages (privacy, returns…): both languages must say the same things.
import { describe, expect, it } from "vitest";
import { INFO_PAGES, infoPages, UPDATED } from "@/content/info-pages";

describe("information pages", () => {
  it("the date of the last change is a real date", () => {
    expect(UPDATED).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Number.isNaN(new Date(UPDATED).getTime())).toBe(false);
  });

  for (const slug of INFO_PAGES) {
    it(`${slug}: Arabic and English have the same sections, lists and list lengths, and no empty text`, () => {
      const { ar, en } = infoPages[slug];
      expect(ar.sections.length).toBe(en.sections.length);
      ar.sections.forEach((s, i) => {
        const e = en.sections[i];
        expect(s.blocks.map((b) => (typeof b === "string" ? "p" : b.length)), `${slug} section ${i + 1}`).toEqual(
          e.blocks.map((b) => (typeof b === "string" ? "p" : b.length)),
        );
      });
      const texts = [ar, en].flatMap((p) => [p.title, p.description, ...p.sections.flatMap((s) => [s.heading, ...s.blocks.flat()])]);
      for (const text of texts) expect(text.trim().length).toBeGreaterThan(0);
    });
  }

  it("the Arabic texts are really Arabic (no English sentence left untranslated)", () => {
    for (const slug of INFO_PAGES)
      for (const s of infoPages[slug].ar.sections)
        for (const text of [s.heading, ...s.blocks.flat()]) expect(text, `${slug}: ${text}`).toMatch(/[\u0600-\u06FF]/);
  });
});
