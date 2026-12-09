import type { ReactNode } from "react";

type Tone = "neutral" | "brand" | "accent" | "success" | "warning";

const tones: Record<Tone, string> = {
  neutral: "bg-canvas text-muted border border-line",
  brand: "bg-primary-50 text-primary-800",
  accent: "bg-accent-100 text-accent-700",
  success: "bg-primary-50 text-success",
  warning: "bg-warning-bg text-warning-ink",
};

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-medium ${tones[tone]}`}>
      {children}
    </span>
  );
}
