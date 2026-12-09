import type { ComponentProps, ReactNode } from "react";

// Shared look for text inputs and dropdowns. text-base (16px) stops iPhones from zooming in on focus.
const control =
  "w-full min-h-12 rounded-control border-2 border-line bg-surface px-4 text-base text-ink " +
  "placeholder:text-muted focus:border-primary-600 focus:outline-none aria-[invalid=true]:border-danger";

type FieldProps = {
  label: string;
  id: string;
  hint?: string;
  error?: string;
  children: ReactNode;
};

/** A label + control + hint/error, wired together so screen readers announce them correctly. */
export function Field({ label, id, hint, error, children }: FieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function TextInput({ invalid, ...props }: ComponentProps<"input"> & { invalid?: boolean }) {
  const describedBy = props.id ? `${props.id}-${invalid ? "error" : "hint"}` : undefined;
  return <input className={control} aria-invalid={invalid || undefined} aria-describedby={describedBy} {...props} />;
}

export function Select(props: ComponentProps<"select">) {
  return <select className={`${control} appearance-auto`} {...props} />;
}

type RadioCardProps = Omit<ComponentProps<"input">, "type"> & { title: string; description?: string };

/** A big, easy-to-tap radio option (used for payment methods). */
export function RadioCard({ title, description, ...props }: RadioCardProps) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-control border-2 border-line bg-surface p-4 has-[:checked]:border-primary-700 has-[:checked]:bg-primary-50">
      <input type="radio" className="mt-1 size-5 accent-primary-700" {...props} />
      <span className="flex flex-col">
        <span className="font-semibold">{title}</span>
        {description && <span className="text-sm text-muted">{description}</span>}
      </span>
    </label>
  );
}
