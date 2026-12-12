"use server";
// Owner-only: create a product with its photos.
//
// Uploads are a classic attack door, so the server checks everything again, whatever the browser did:
//  • who: logged in, 2FA, and allowed to create products
//  • what: at most 6 files, each an image (checked by its first bytes, not just its name) and ≤ 1.5 MB
//  • where: we choose the file name; nothing the user typed becomes a path
// The product starts hidden. If saving to the database fails, the photos just uploaded are deleted
// again, so no orphan files are left behind.
import { put, del } from "@vercel/blob";
import { updateTag } from "next/cache";
import { z } from "zod";
import { audit, requireAdminAction } from "@/lib/admin";
import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { report } from "@/lib/report";

export type NewProductError = "fields" | "slug" | "slugTaken" | "photos" | "upload" | "generic";
export type NewProductResult = { ok: true; slug: string } | { ok: false; error: NewProductError };

const MAX_PHOTOS = 6;
const MAX_BYTES = 1.5 * 1024 * 1024;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const lines = z.string().transform((s) => s.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 12));
const schema = z.object({
  categoryId: z.string().min(1).max(40),
  nameEn: z.string().trim().min(3).max(120),
  nameAr: z.string().trim().min(3).max(120),
  slug: z.string().trim().toLowerCase().max(80),
  summaryEn: z.string().trim().min(10).max(600),
  summaryAr: z.string().trim().min(10).max(600),
  featuresEn: lines,
  featuresAr: lines,
  priceEgp: z.coerce.number().min(1).max(1_000_000),
  stock: z.coerce.number().int().min(0).max(100_000),
});

/** Identify the image type from its first bytes ("magic numbers"): a renamed .exe won't pass. */
async function imageType(file: File): Promise<"webp" | "jpg" | "png" | null> {
  const b = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "png";
  if (String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP") return "webp";
  return null;
}

export async function createProduct(form: FormData): Promise<NewProductResult> {
  const user = await requireAdminAction({ product: ["create"] });

  const parsed = schema.safeParse(Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")));
  if (!parsed.success) return { ok: false, error: "fields" };
  const d = parsed.data;
  if (!SLUG.test(d.slug) || d.slug.length < 3) return { ok: false, error: "slug" };

  const files = form.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length < 1 || files.length > MAX_PHOTOS || files.some((f) => f.size > MAX_BYTES)) return { ok: false, error: "photos" };
  const types = await Promise.all(files.map(imageType));
  if (types.some((t) => !t)) return { ok: false, error: "photos" };

  const [category, taken] = await Promise.all([
    db.category.findUnique({ where: { id: d.categoryId }, select: { id: true } }),
    db.product.findUnique({ where: { slug: d.slug }, select: { id: true } }),
  ]);
  if (!category) return { ok: false, error: "fields" };
  if (taken) return { ok: false, error: "slugTaken" };

  // 1) Upload the photos (in parallel). The random suffix makes every address unguessable and unique.
  let urls: string[];
  try {
    const uploaded = await Promise.all(
      files.map((file, i) =>
        put(`products/${d.slug}/${i + 1}.${types[i]}`, file, {
          access: "public",
          addRandomSuffix: true,
          contentType: `image/${types[i] === "jpg" ? "jpeg" : types[i]}`,
          cacheControlMaxAge: 60 * 60 * 24 * 365, // photos never change: a new photo gets a new address
        }),
      ),
    );
    urls = uploaded.map((u) => u.url);
  } catch (e) {
    report("Photo upload failed", e);
    return { ok: false, error: "upload" };
  }

  // 2) Save the product and its photos in one go
  try {
    await db.product.create({
      data: {
        slug: d.slug,
        categoryId: d.categoryId,
        nameEn: d.nameEn,
        nameAr: d.nameAr,
        summaryEn: d.summaryEn,
        summaryAr: d.summaryAr,
        featuresEn: d.featuresEn,
        featuresAr: d.featuresAr,
        price: Math.round(d.priceEgp * 100),
        stock: d.stock,
        isActive: false,
        images: { create: urls.map((url, i) => ({ url, altEn: d.nameEn, altAr: d.nameAr, sortOrder: i })) },
      },
    });
  } catch (e) {
    await del(urls).catch(() => {}); // don't leave orphan photos behind
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { ok: false, error: "slugTaken" };
    report("createProduct failed", e);
    return { ok: false, error: "generic" };
  }

  await audit(user, "product.create", d.slug, { nameEn: d.nameEn, price: Math.round(d.priceEgp * 100), stock: d.stock, photos: urls.length });
  updateTag("products");
  return { ok: true, slug: d.slug };
}
