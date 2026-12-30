"use client";
import { useEffect } from "react";
import { toast } from "sonner";

/** Falhas de carregamento de código (aba aberta antes de um deploy, chunk antigo, rede)
 *  não devem substituir a tela: avisamos em pt-BR com uma ação de recarga. */
const PATTERN = /chunk|loading .*failed|failed to fetch|networkerror|load failed|fetch failed|server action|action.*(?:not found|não encontrad)|failed to find|stale|404|500/i;

export function StaleDeploymentGuard() {
  useEffect(() => {
    let shown = false;
    const notify = () => {
      if (shown) return;
      shown = true;
      toast.error("O sistema foi atualizado ou a conexão falhou.", {
        description: "Recarregue a página para continuar. Seus dados estão preservados.",
        duration: Infinity,
        action: { label: "Recarregar", onClick: () => window.location.reload() },
      });
    };
    const describe = (value: unknown) => `${value instanceof Error ? value.message : String(value ?? "")}`;
    const onError = (event: ErrorEvent) => {
      const target = event.target as HTMLElement | null;
      const asset = target && target !== (window as unknown as HTMLElement) ? (target as { src?: string; href?: string }).src ?? (target as { href?: string }).href ?? "" : "";
      if ((asset && /\/_next\/static\//.test(asset)) || PATTERN.test(`${event.message ?? ""} ${describe(event.error)}`)) notify();
    };
    const onRejection = (event: PromiseRejectionEvent) => { if (PATTERN.test(describe(event.reason))) notify(); };
    window.addEventListener("error", onError, true);
    window.addEventListener("unhandledrejection", onRejection);
    return () => { window.removeEventListener("error", onError, true); window.removeEventListener("unhandledrejection", onRejection); };
  }, []);
  return null;
}
