// /ar/terms and /en/terms — the text is in src/content/info-pages.ts
import { InfoPage, infoMetadata } from "@/components/info-page";

export const generateMetadata = () => infoMetadata("terms");

export default function Page() {
  return <InfoPage slug="terms" />;
}
