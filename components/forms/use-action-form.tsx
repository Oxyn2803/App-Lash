"use client";
import { useState, useTransition } from "react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import type { ActionResult } from "@/app/actions";
import { safeAction } from "@/lib/action-result";

export function useActionForm({ successMessage = "Salvo com sucesso.", onSuccess }: { successMessage?: string; onSuccess?: () => void } = {}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState<string | null>(null);
  const router = useRouter();

  function submit(action: () => Promise<ActionResult<unknown>>) {
    setError(null); setConflict(null);
    startTransition(async () => {
      const result = await safeAction(action);
      if (result.ok) {
        toast.success(successMessage);
        onSuccess?.();
        router.refresh();
      } else if (result.conflict) {
        setConflict(result.error);
      } else {
        setError(result.error);
        toast.error(result.error);
      }
    });
  }
  return { pending, error, conflict, setConflict, submit };
}

export function FormError({ error }: { error: string | null }) {
  if (!error) return null;
  return <div role="alert" className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-3 py-2 text-sm text-[var(--danger)]">{error}</div>;
}

export function ConflictNotice({ message, onConfirm, pending }: { message: string; onConfirm: () => void; pending: boolean }) {
  return (
    <div className="rounded-xl border border-[var(--warning)]/30 bg-[var(--warning-soft)] p-3 text-sm text-[var(--warning)]">
      <p>{message}</p>
      <button type="button" className="btn btn-sm btn-outline mt-2" disabled={pending} onClick={onConfirm}>
        Confirmar mesmo assim
      </button>
    </div>
  );
}

export function SubmitButton({ pending, label = "Salvar", className }: { pending: boolean; label?: string; className?: string }) {
  return (
    <button type="submit" disabled={pending} className={cn("btn btn-primary w-full sm:w-auto", className)}>
      {pending ? "Salvando…" : label}
    </button>
  );
}
