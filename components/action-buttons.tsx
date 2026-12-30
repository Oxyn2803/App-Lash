"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Download, RotateCcw } from "lucide-react";
import type { ActionResult } from "@/app/actions";
import { exportBackupAction } from "@/app/actions";
import { cn } from "@/lib/utils";
import { safeAction } from "@/lib/action-result";

export function ActionButton({ action, label, variant = "outline", size = "sm", confirmMessage, successMessage = "Atualizado com sucesso.", icon: Icon }: {
  action: () => Promise<ActionResult<unknown>>;
  label: string;
  variant?: "outline" | "ghost" | "primary" | "danger";
  size?: "sm" | "normal";
  confirmMessage?: string;
  successMessage?: string;
  icon?: React.ComponentType<{ size?: number }>;
}) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  return (
    <button type="button" disabled={pending} onClick={() => {
      if (confirmMessage && !window.confirm(confirmMessage)) return;
      startTransition(async () => {
        const result = await safeAction(action);
        if (result.ok) { toast.success(successMessage); router.refresh(); }
        else toast.error(result.error);
      });
    }} className={cn("btn", `btn-${variant}`, size === "sm" ? "btn-sm" : "")}>
      {Icon && <Icon size={15} />} {pending ? "Aguarde…" : label}
    </button>
  );
}

export function ExportButton() {
  const [pending, startTransition] = useTransition();
  return (
    <button type="button" disabled={pending} className="btn btn-outline" onClick={() => startTransition(async () => {
      const result = await safeAction(exportBackupAction);
      if (!result.ok) { toast.error(result.error); return; }
      const blob = new Blob([JSON.stringify(result.data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `duda-lash-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click(); URL.revokeObjectURL(url);
      toast.success("Backup exportado em JSON.");
    })}>
      <Download size={16} /> {pending ? "Gerando…" : "Exportar backup"}
    </button>
  );
}

export function RestoreButton({ action }: { action: () => Promise<ActionResult<unknown>> }) {
  return <ActionButton action={action} label="Reativar" icon={RotateCcw} successMessage="Lançamento reativado." />;
}
