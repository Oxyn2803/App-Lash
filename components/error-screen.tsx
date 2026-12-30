"use client";
import { ArrowLeft, RotateCw, Sparkles } from "lucide-react";

/** Tela de recuperação em pt-BR, no lugar da página genérica em inglês do Next.js. */
export function ErrorScreen({ reset, retry, digest }: { reset?: () => void; retry?: () => void; digest?: string }) {
  const tryAgain = async () => {
    if (retry) retry();
    else reset?.();
  };
  return (
    <main className="flex min-h-[60dvh] items-center justify-center px-5 py-10">
      <div className="card w-full max-w-md animate-rise p-6 text-center sm:p-8">
        <span className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-[#101D3A] font-display text-xl text-[#F8F7F4]">D</span>
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--primary)]">DUDA LASH DESIGNER</p>
        <h1 className="mt-2 font-display text-3xl leading-tight">Não foi possível abrir esta tela</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-[var(--muted)]">
          Ocorreu um problema inesperado. Se o sistema foi atualizado agora ou a conexão oscilou, recarregue a página para continuar. Seus dados estão preservados.
        </p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button type="button" onClick={tryAgain} className="btn btn-primary"><RotateCw size={16} /> Tentar novamente</button>
          <button type="button" onClick={() => window.location.reload()} className="btn btn-outline">Recarregar página</button>
        </div>
        {/* Link nativo: esta tela também é usada por global-error.tsx, sem o AppRouterContext. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--primary)] hover:underline">
          <ArrowLeft size={14} /> Voltar ao início
        </a>
        {digest && <p className="mt-5 flex items-center justify-center gap-1 text-xs text-[var(--muted)]"><Sparkles size={12} /> Código do erro: {digest}</p>}
      </div>
    </main>
  );
}
