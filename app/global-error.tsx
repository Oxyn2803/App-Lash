"use client";
import "./globals.css";
import { ErrorScreen } from "@/components/error-screen";

/** Substitui o layout raiz quando o próprio layout falha: precisa de <html> e <body>. */
export default function GlobalError({ error, reset, retry }: {
  error: Error & { digest?: string };
  reset: () => void;
  retry?: () => void;
}) {
  return (
    <html lang="pt-BR">
      <body><ErrorScreen reset={reset} retry={retry} digest={error?.digest} /></body>
    </html>
  );
}
