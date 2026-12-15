// /ar/faq and /en/faq — the text is in src/content/info-pages.ts
import { InfoPage, infoMetadata } from "@/components/info-page";

export const generateMetadata = () => infoMetadata("faq");

export default function Page() {
  return <InfoPage slug="faq" />;
}
