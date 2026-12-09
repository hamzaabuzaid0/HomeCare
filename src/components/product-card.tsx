import Image from "next/image";
import { formatPrice, type Locale } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export type ProductCardData = {
  slug: string;
  name: string;
  price: number; // piasters
  imageSrc: string;
  inStock: boolean;
  badge?: string;
};

const labels = {
  ar: { add: "أضف للسلة", out: "غير متوفر حاليًا" },
  en: { add: "Add to cart", out: "Out of stock" },
};

/** One product in a grid: photo, name, price and an add-to-cart button. */
export function ProductCard({ product, locale }: { product: ProductCardData; locale: Locale }) {
  const t = labels[locale];
  return (
    <article className="flex flex-col overflow-hidden rounded-card bg-surface shadow-card">
      <div className="relative aspect-square bg-white">
        <Image
          src={product.imageSrc}
          alt={product.name}
          fill
          sizes="(min-width: 1024px) 25vw, 50vw"
          className="object-contain p-2"
        />
        {product.badge && (
          <span className="absolute start-2 top-2">
            <Badge tone="accent">{product.badge}</Badge>
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <h3 className="line-clamp-2 text-sm font-semibold leading-snug">{product.name}</h3>
        <p className="mt-auto text-lg font-bold text-primary-800">{formatPrice(product.price, locale)}</p>
        <Button fullWidth disabled={!product.inStock}>
          {product.inStock ? t.add : t.out}
        </Button>
      </div>
    </article>
  );
}
