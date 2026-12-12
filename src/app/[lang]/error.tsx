"use client"; // shown instead of a page that crashed, in the store and in the admin

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { reportProblem } from "@/lib/report-client";

// Written here and not in the dictionaries: this page must still work when other things are broken
const TEXT = {
  ar: { title: "حصلت مشكلة عندنا", text: "آسفين! المشكلة مش منك، وعرفنا بيها. جرّب تاني بعد لحظات.", retry: "جرّب تاني", home: "الرجوع للرئيسية" },
  en: { title: "Something went wrong on our side", text: "Sorry! It's not you, and we've been told about it. Please try again in a moment.", retry: "Try again", home: "Back to home" },
};

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const locale = usePathname().startsWith("/en") ? "en" : "ar";
  const t = TEXT[locale];
  useEffect(() => reportProblem(error), [error]);
  return (
    <main className="mx-auto flex max-w-lg flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <h1 className="text-2xl font-bold">{t.title}</h1>
      <p className="text-muted">{t.text}</p>
      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" onClick={() => retry()} className="inline-flex min-h-12 cursor-pointer items-center rounded-full bg-primary-700 px-6 font-semibold text-white hover:bg-primary-800">
          {t.retry}
        </button>
        {/* A normal link on purpose: it loads everything fresh */}
        <a href={`/${locale}`} className="inline-flex min-h-12 items-center rounded-full px-6 font-semibold text-primary-800 underline">
          {t.home}
        </a>
      </div>
    </main>
  );
}
