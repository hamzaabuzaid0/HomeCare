// /ar/contact and /en/contact — the text is in src/content/info-pages.ts
import { InfoPage, infoMetadata } from "@/components/info-page";

export const generateMetadata = () => infoMetadata("contact");

export default function Page() {
  return <InfoPage slug="contact" />;
}
