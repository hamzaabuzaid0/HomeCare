// Catches every address no other page claims (/ar/anything), so visitors see our own "page not found"
// in their language, with the menu, instead of Next.js's bare English one.
import { notFound } from "next/navigation";

export default function UnknownAddress() {
  notFound();
}
