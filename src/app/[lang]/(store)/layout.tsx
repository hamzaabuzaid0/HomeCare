// "(store)" in brackets is a ROUTE GROUP: it groups the shop pages under one layout
// without adding anything to the address (/ar/cart, not /ar/store/cart).
import { StoreFrame } from "@/components/store-frame";

export default function StoreLayout({ children }: LayoutProps<"/[lang]">) {
  return <StoreFrame>{children}</StoreFrame>;
}
