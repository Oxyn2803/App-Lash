"use client";
import { ErrorScreen } from "@/components/error-screen";

/** Mantém o layout (sidebar/navegação) quando uma tela interna falha. */
export default function AppError({ error, reset, retry }: {
  error: Error & { digest?: string };
  reset: () => void;
  retry?: () => void;
}) {
  return <ErrorScreen reset={reset} retry={retry} digest={error?.digest} />;
}
