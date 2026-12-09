// Seed script: fills the database with starting data.
// Run with:  npx prisma db seed
// It is safe to run many times: "upsert" = update if it exists, insert if it doesn't.

import { config } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import catalog from "../products/catalog.json";

config({ path: ".env.local" });

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const egp = (pounds: number) => Math.round(pounds * 100); // pounds → piasters

// Delivery fees from docs/requirements.md (placeholders, easy to change later)
const ZONES = {
  greaterCairo: { fee: 60, min: 2, max: 4 },
  alexDelta: { fee: 75, min: 3, max: 5 },
  rest: { fee: 90, min: 3, max: 6 },
} as const;

const GOVERNORATES: [code: string, nameAr: string, nameEn: string, zone: keyof typeof ZONES][] = [
  ["CAI", "القاهرة", "Cairo", "greaterCairo"],
  ["GIZ", "الجيزة", "Giza", "greaterCairo"],
  ["QLY", "القليوبية", "Qalyubia", "greaterCairo"],
  ["ALX", "الإسكندرية", "Alexandria", "alexDelta"],
  ["DAK", "الدقهلية", "Dakahlia", "alexDelta"],
  ["SHR", "الشرقية", "Sharqia", "alexDelta"],
  ["GHR", "الغربية", "Gharbia", "alexDelta"],
  ["MNF", "المنوفية", "Monufia", "alexDelta"],
  ["BEH", "البحيرة", "Beheira", "alexDelta"],
  ["KFS", "كفر الشيخ", "Kafr El Sheikh", "alexDelta"],
  ["DMT", "دمياط", "Damietta", "alexDelta"],
  ["PTS", "بورسعيد", "Port Said", "rest"],
  ["ISM", "الإسماعيلية", "Ismailia", "rest"],
  ["SUZ", "السويس", "Suez", "rest"],
  ["FYM", "الفيوم", "Faiyum", "rest"],
  ["BNS", "بني سويف", "Beni Suef", "rest"],
  ["MNY", "المنيا", "Minya", "rest"],
  ["AST", "أسيوط", "Asyut", "rest"],
  ["SHG", "سوهاج", "Sohag", "rest"],
  ["QNA", "قنا", "Qena", "rest"],
  ["LXR", "الأقصر", "Luxor", "rest"],
  ["ASN", "أسوان", "Aswan", "rest"],
  ["RED", "البحر الأحمر", "Red Sea", "rest"],
  ["WAD", "الوادي الجديد", "New Valley", "rest"],
  ["MAT", "مطروح", "Matrouh", "rest"],
  ["NSI", "شمال سيناء", "North Sinai", "rest"],
  ["SSI", "جنوب سيناء", "South Sinai", "rest"],
];

async function main() {
  // 1. Categories
  for (const [index, c] of catalog.categories.entries()) {
    await prisma.category.upsert({
      where: { slug: c.id },
      update: { nameAr: c.name_ar, nameEn: c.name_en, sortOrder: index },
      create: { slug: c.id, nameAr: c.name_ar, nameEn: c.name_en, sortOrder: index },
    });
  }
  console.log(`✓ ${catalog.categories.length} categories`);

  // 2. Products (+ their image)
  for (const p of catalog.products) {
    const category = await prisma.category.findUniqueOrThrow({ where: { slug: p.category } });
    const data = {
      categoryId: category.id,
      nameAr: p.name_ar,
      nameEn: p.name_en,
      summaryAr: p.summary_ar,
      summaryEn: p.summary_en,
      featuresAr: p.features_ar,
      featuresEn: p.features_en,
      specs: p.specs,
      price: egp(p.price),
    };
    const product = await prisma.product.upsert({
      where: { slug: p.slug },
      update: data, // keep the current stock when re-seeding
      create: { slug: p.slug, stock: 20, ...data },
    });

    // Replace the product's images with the one from the catalogue
    await prisma.productImage.deleteMany({ where: { productId: product.id } });
    await prisma.productImage.create({
      data: {
        productId: product.id,
        url: `/images/products/${p.slug}.jpg`,
        altAr: p.name_ar,
        altEn: p.name_en,
      },
    });
  }
  console.log(`✓ ${catalog.products.length} products`);

  // 3. Governorates + delivery fees
  for (const [index, [code, nameAr, nameEn, zone]] of GOVERNORATES.entries()) {
    const z = ZONES[zone];
    const data = { nameAr, nameEn, deliveryFee: egp(z.fee), deliveryDaysMin: z.min, deliveryDaysMax: z.max, sortOrder: index };
    await prisma.governorate.upsert({ where: { code }, update: data, create: { code, ...data } });
  }
  console.log(`✓ ${GOVERNORATES.length} governorates`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
