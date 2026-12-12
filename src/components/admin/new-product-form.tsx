"use client";
// New product form. Photos are shrunk IN THE BROWSER before uploading: a 6 MB phone photo becomes
// a ~300 KB WebP of at most 1600 px. Faster uploads, less storage, and the shop loads quicker.
import { useEffect, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import type { Dictionary } from "@/i18n";
import type { Locale } from "@/lib/format";
import { createProduct, type NewProductError } from "@/app/[lang]/admin/(panel)/products/new/actions";
import { Alert, buttonClass, inputClass } from "@/components/admin/ui";

const MAX_PHOTOS = 6;
const MAX_SIDE = 1600;

/** Draw the photo on a canvas at most 1600 px wide/high and export it as WebP. */
async function shrink(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.85));
  if (!blob) throw new Error("Could not convert photo");
  return new File([blob], file.name.replace(/\.\w+$/, "") + ".webp", { type: "image/webp" });
}

/** "Heating Belt for Cramps!" → "heating-belt-for-cramps" */
const toSlug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);

type Photo = { file: File; preview: string };

export function NewProductForm(props: { locale: Locale; categories: { id: string; name: string }[]; t: Dictionary["admin"]["products"] }) {
  const { t, locale } = props;
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [preparing, setPreparing] = useState(false);
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [error, setError] = useState<NewProductError | null>(null);
  const [created, setCreated] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // Free the browser memory used by preview images when they're removed or the page closes
  useEffect(() => () => photos.forEach((p) => URL.revokeObjectURL(p.preview)), [photos]);

  async function addPhotos(list: FileList | null) {
    if (!list?.length) return;
    setPreparing(true);
    setError(null);
    try {
      const room = MAX_PHOTOS - photos.length;
      const ok = [...list].filter((f) => /^image\/(jpeg|png|webp)$/.test(f.type)).slice(0, room);
      if (ok.length < list.length) setError("photos");
      const shrunk = await Promise.all(ok.map(shrink));
      setPhotos((prev) => [...prev, ...shrunk.map((file) => ({ file, preview: URL.createObjectURL(file) }))]);
    } catch {
      setError("photos");
    } finally {
      setPreparing(false);
    }
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    data.delete("picker");
    data.set("slug", slug);
    photos.forEach((p) => data.append("photos", p.file));
    if (photos.length === 0) return setError("photos");
    setError(null);
    startTransition(async () => {
      const r = await createProduct(data).catch(() => ({ ok: false as const, error: "generic" as const }));
      if (r.ok) {
        setCreated(r.slug);
        setPhotos([]);
        form.reset();
        setSlug("");
        setSlugEdited(false);
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else setError(r.error);
    });
  }

  const label = "flex flex-col gap-1 text-sm font-semibold";
  const area = `${inputClass} min-h-24 py-2`;
  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
      {created && (
        <div className="flex flex-col gap-2 sm:col-span-2">
          <Alert tone="success">{t.created}</Alert>
          <Link href={`/${locale}/admin/products`} className="text-sm font-semibold text-primary-700 underline">
            {t.viewInStore}
          </Link>
        </div>
      )}
      <label className={`${label} sm:col-span-2`}>
        {t.category}
        <select name="categoryId" required className={inputClass} defaultValue="">
          <option value="" disabled>—</option>
          {props.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      <label className={label}>
        {t.nameEn}
        <input name="nameEn" required maxLength={120} dir="ltr" className={inputClass}
          onChange={(e) => { if (!slugEdited) setSlug(toSlug(e.target.value)); }} />
      </label>
      <label className={label}>
        {t.nameAr}
        <input name="nameAr" required maxLength={120} dir="rtl" className={inputClass} />
      </label>
      <label className={`${label} sm:col-span-2`}>
        {t.slug}
        <span dir="ltr" className="flex items-center gap-1">
          <span className="text-muted">/p/</span>
          <input value={slug} onChange={(e) => { setSlug(e.target.value.toLowerCase()); setSlugEdited(true); }} required maxLength={80} className={inputClass} />
        </span>
        <span className="text-xs font-normal text-muted">{t.slugHint}</span>
      </label>
      <label className={label}>
        {t.summaryEn}
        <textarea name="summaryEn" required maxLength={600} dir="ltr" className={area} />
      </label>
      <label className={label}>
        {t.summaryAr}
        <textarea name="summaryAr" required maxLength={600} dir="rtl" className={area} />
      </label>
      <label className={label}>
        {t.featuresEn}
        <textarea name="featuresEn" maxLength={1500} dir="ltr" className={area} />
      </label>
      <label className={label}>
        {t.featuresAr}
        <textarea name="featuresAr" maxLength={1500} dir="rtl" className={area} />
      </label>
      <label className={label}>
        {t.price}
        <input name="priceEgp" type="number" required min={1} max={1000000} step={0.01} dir="ltr" className={inputClass} />
      </label>
      <label className={label}>
        {t.stock}
        <input name="stock" type="number" required min={0} max={100000} step={1} dir="ltr" className={inputClass} />
      </label>

      <fieldset className="flex flex-col gap-2 sm:col-span-2">
        <legend className="text-sm font-semibold">{t.photos}</legend>
        <p className="text-xs text-muted">{t.photosHint}</p>
        <ul className="flex flex-wrap gap-2">
          {photos.map((p, i) => (
            <li key={p.preview} className="flex w-28 flex-col gap-1">
              {/* eslint-disable-next-line @next/next/no-img-element -- local preview of a file not uploaded yet */}
              <img src={p.preview} alt="" className={`aspect-square w-28 rounded-control border object-contain ${i === 0 ? "border-primary-700 border-2" : "border-line"}`} />
              <button type="button" className="text-xs font-semibold text-danger hover:underline" onClick={() => setPhotos(photos.filter((x) => x !== p))}>
                {t.removePhoto}
              </button>
            </li>
          ))}
        </ul>
        {photos.length < MAX_PHOTOS && (
          <input name="picker" type="file" aria-label={t.photos} accept="image/jpeg,image/png,image/webp" multiple disabled={preparing}
            onChange={(e) => { void addPhotos(e.target.files); e.target.value = ""; }}
            className="text-sm file:me-3 file:min-h-11 file:rounded-control file:border file:border-line file:bg-surface file:px-4 file:font-semibold" />
        )}
        {preparing && <p className="text-sm text-muted">{t.preparing}</p>}
      </fieldset>

      <div className="flex flex-col gap-2 sm:col-span-2">
        {error && <Alert>{t.errors[error]}</Alert>}
        <button className={`${buttonClass} self-start`} disabled={pending || preparing}>
          {pending ? t.creating : t.create}
        </button>
      </div>
    </form>
  );
}
