"use client";

import type {
  InputHTMLAttributes,
  ReactNode,
  TextareaHTMLAttributes,
} from "react";

import { cn } from "@/lib/utils";

/*
 * Firmalar ekranının form alanları: etiket, zorunlu işareti, alan altında hata
 * ya da ipucu. Hata ekran okuyucuya da bağlanır (aria-invalid, aria-describedby).
 */

const base =
  "w-full rounded-lg border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function FormField({
  id,
  label,
  required,
  error,
  hint,
  children,
  className,
}: {
  id: string;
  label: ReactNode;
  required?: boolean;
  error?: string | null;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
        {required && (
          <span className="text-destructive" aria-hidden>
            {" "}
            *
          </span>
        )}
      </label>
      {children}
      {error ? (
        <span id={`${id}-error`} className="text-xs text-destructive">
          {error}
        </span>
      ) : (
        hint && (
          <span id={`${id}-hint`} className="text-xs text-muted-foreground">
            {hint}
          </span>
        )
      )}
    </div>
  );
}

type Common = { id: string; error?: string | null; hasHint?: boolean };

export function TextInput({
  id,
  error,
  hasHint,
  className,
  ...rest
}: Common & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      id={id}
      aria-invalid={error ? true : undefined}
      aria-describedby={
        error ? `${id}-error` : hasHint ? `${id}-hint` : undefined
      }
      className={cn(
        base,
        "h-10",
        error ? "border-destructive" : "border-input",
        className,
      )}
      {...rest}
    />
  );
}

export function TextArea({
  id,
  error,
  hasHint,
  className,
  ...rest
}: Common & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      id={id}
      aria-invalid={error ? true : undefined}
      aria-describedby={
        error ? `${id}-error` : hasHint ? `${id}-hint` : undefined
      }
      className={cn(
        base,
        "py-2",
        error ? "border-destructive" : "border-input",
        className,
      )}
      {...rest}
    />
  );
}
