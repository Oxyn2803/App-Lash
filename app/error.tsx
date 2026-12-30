"use client";
import { ErrorScreen } from "@/components/error-screen";

export default function RootError({ error, reset, retry }: {
  error: Error & { digest?: string };
  reset: () => void;
  retry?: () => void;
}) {
  return <ErrorScreen reset={reset} retry={retry} digest={error?.digest} />;
}
