// /ar/privacy and /en/privacy — the text is in src/content/info-pages.ts
import { InfoPage, infoMetadata } from "@/components/info-page";

export const generateMetadata = () => infoMetadata("privacy");

export default function Page() {
  return <InfoPage slug="privacy" />;
}
