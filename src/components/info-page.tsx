// One layout for all information pages (about, contact, FAQ, returns, privacy, terms, medical disclaimer).
// The texts are in src/content/info-pages.ts. Each page file only says which text to show.
import type { Metadata } from "next";
import { fill } from "@/i18n";
import { getDictionary, getLocale } from "@/i18n/server";
import { infoPages, UPDATED, type Block, type InfoSlug } from "@/content/info-pages";
import { whatsappLink } from "@/lib/site";
import { WhatsAppIcon } from "@/components/whatsapp-button";

export async function infoMetadata(slug: InfoSlug): Promise<Metadata> {
  const locale = await getLocale();
  const page = infoPages[slug][locale];
  return {
    title: page.title,
    description: page.description,
    alternates: { languages: { ar: `/ar/${slug}`, en: `/en/${slug}` } },
  };
}

function BlockView({ block }: { block: Block }) {
  if (typeof block === "string") return <p className="leading-relaxed">{block}</p>;
  return (
    <ul className="flex list-disc flex-col gap-1.5 ps-6 leading-relaxed">
      {block.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

export async function InfoPage({ slug }: { slug: InfoSlug }) {
  const [locale, t] = await Promise.all([getLocale(), getDictionary()]);
  const page = infoPages[slug][locale];
  const date = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", { dateStyle: "long", timeZone: "Africa/Cairo" }).format(
    new Date(`${UPDATED}T12:00:00Z`),
  );
  // Every page that talks about asking us gets a WhatsApp button at the end
  const showWhatsApp = slug === "contact" || slug === "returns" || slug === "privacy" || slug === "faq";

  return (
    <article className="mx-auto flex max-w-3xl flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold">{page.title}</h1>
        <p className="text-muted">{page.description}</p>
      </header>
      <p role="note" className="rounded-card bg-warning-bg p-4 text-sm text-warning-ink">
        {t.info.demoNote}
      </p>

      {page.sections.map((s) => (
        <section key={s.heading} className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">{s.heading}</h2>
          {s.blocks.map((b, i) => (
            <BlockView key={i} block={b} />
          ))}
        </section>
      ))}

      {showWhatsApp && (
        <a
          href={whatsappLink(t.whatsapp.general)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-12 items-center justify-center gap-2 self-start rounded-full bg-primary-700 px-5 font-semibold text-white hover:bg-primary-800"
        >
          <WhatsAppIcon className="size-5" />
          {t.info.whatsappButton}
        </a>
      )}

      <p className="text-sm text-muted">{fill(t.info.updated, { date })}</p>
    </article>
  );
}
