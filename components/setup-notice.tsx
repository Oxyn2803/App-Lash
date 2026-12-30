export function SetupNotice() {
  return (
    <div className="no-print mb-5 rounded-2xl border border-[var(--warning)]/30 bg-[var(--warning-soft)] px-4 py-3 text-sm text-[var(--warning)]">
      <strong>Modo local de desenvolvimento.</strong> Os dados são gravados em arquivo neste ambiente. Para produção, configure o Supabase e as variáveis de ambiente na Vercel; o modo local é automaticamente desativado.
    </div>
  );
}
