// /ar/medical and /en/medical — the text is in src/content/info-pages.ts
import { InfoPage, infoMetadata } from "@/components/info-page";

export const generateMetadata = () => infoMetadata("medical");

export default function Page() {
  return <InfoPage slug="medical" />;
}
