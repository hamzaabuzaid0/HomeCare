// Small shared building blocks for admin screens.
import type { ReactNode } from "react";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-card border border-line bg-surface p-4 ${className}`}>{children}</section>;
}

export function Alert({ tone = "danger", children }: { tone?: "danger" | "success" | "warning"; children: ReactNode }) {
  const styles = {
    danger: "border-danger/30 bg-danger/5 text-danger",
    success: "border-success/30 bg-success/5 text-success",
    warning: "border-warning-ink/20 bg-warning-bg text-warning-ink",
  }[tone];
  return (
    <p role={tone === "danger" ? "alert" : "status"} className={`rounded-control border px-3 py-2 text-sm ${styles}`}>
      {children}
    </p>
  );
}

export const inputClass =
  "min-h-11 w-full rounded-control border border-line bg-surface px-3 text-base focus:border-primary-500 focus:outline-none";
export const buttonClass =
  "inline-flex min-h-11 items-center justify-center rounded-control bg-primary-700 px-4 font-semibold text-white hover:bg-primary-800 disabled:opacity-60";
export const secondaryButtonClass =
  "inline-flex min-h-11 items-center justify-center rounded-control border border-line bg-surface px-4 font-semibold text-ink hover:bg-primary-50 disabled:opacity-60";

/** Grey pulsing placeholder while a section loads (a "skeleton"). */
export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`animate-pulse rounded-control bg-line/60 ${className}`} />;
}

export function TableSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-2" aria-busy="true">
      <Skeleton className="h-10 w-full" />
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-14 w-full" />
      ))}
    </div>
  );
}

const statusColors: Record<string, string> = {
  NEW: "bg-accent-100 text-accent-700",
  CONFIRMED: "bg-primary-100 text-primary-800",
  SHIPPED: "bg-primary-100 text-primary-800",
  DELIVERED: "bg-success/10 text-success",
  CANCELLED: "bg-line text-muted",
  RETURNED: "bg-line text-muted",
  PAID: "bg-success/10 text-success",
  PENDING: "bg-warning-bg text-warning-ink",
  FAILED: "bg-danger/10 text-danger",
  REFUNDED: "bg-line text-muted",
};

export function Badge({ value, label }: { value: string; label: string }) {
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusColors[value] ?? "bg-line"}`}>{label}</span>;
}
