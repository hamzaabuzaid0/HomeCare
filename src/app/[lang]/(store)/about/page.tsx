// /ar/about and /en/about — the text is in src/content/info-pages.ts
import { InfoPage, infoMetadata } from "@/components/info-page";

export const generateMetadata = () => infoMetadata("about");

export default function Page() {
  return <InfoPage slug="about" />;
}
