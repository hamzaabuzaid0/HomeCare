// "(store)" in brackets is a ROUTE GROUP: it groups the shop pages under one layout
// without adding anything to the address (/ar/cart, not /ar/store/cart).
import { StoreFrame } from "@/components/store-frame";
import { VisitorCount } from "@/components/visitor-count";

export default function StoreLayout({ children }: LayoutProps<"/[lang]">) {
  return (
    <>
      <StoreFrame>{children}</StoreFrame>
      {/* Here and not in StoreFrame: the 404 page uses that too, and would be counted twice */}
      <VisitorCount />
    </>
  );
}
