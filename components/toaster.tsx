"use client";
import { Toaster as Sonner } from "sonner";

export function Toaster() {
  return (
    <Sonner
      position="top-center"
      richColors
      closeButton
      toastOptions={{ className: "font-sans", style: { background: "var(--surface)", color: "var(--foreground)", border: "1px solid var(--border)" } }}
    />
  );
}
