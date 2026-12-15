// /ar/returns and /en/returns — the text is in src/content/info-pages.ts
import { InfoPage, infoMetadata } from "@/components/info-page";

export const generateMetadata = () => infoMetadata("returns");

export default function Page() {
  return <InfoPage slug="returns" />;
}
