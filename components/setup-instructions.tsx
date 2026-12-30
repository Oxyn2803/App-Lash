import { Database, Settings2 } from "lucide-react";

export function SetupInstructions() {
  return (
    <div className="card p-6 space-y-4">
      <div className="flex items-center gap-2 text-[var(--primary)]"><Database size={18} /><h2 className="font-display text-xl">Configuração necessária</h2></div>
      <p className="text-sm text-[var(--muted)]">A aplicação ainda não está conectada ao banco de dados. Nenhum dado é exibido até que a configuração seja concluída.</p>
      <ol className="space-y-3 text-sm">
        <li className="rounded-xl bg-[var(--surface-2)] p-3"><strong>1.</strong> Crie o projeto no Supabase e execute <code>supabase/migrations/0001_init.sql</code> no SQL Editor.</li>
        <li className="rounded-xl bg-[var(--surface-2)] p-3"><strong>2.</strong> Crie a conta administrativa no Supabase Auth (com cadastro público desabilitado) e vincule o e-mail em <code>ADMIN_EMAIL</code>.</li>
        <li className="rounded-xl bg-[var(--surface-2)] p-3"><strong>3.</strong> Defina <code>NEXT_PUBLIC_SUPABASE_URL</code>, <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> e <code>ADMIN_EMAIL</code> na Vercel.</li>
      </ol>
      <div className="flex items-start gap-2 rounded-xl border border-[var(--border)] p-3 text-xs text-[var(--muted)]">
        <Settings2 size={15} className="mt-0.5 shrink-0" />
        <p>O guia completo está em <code>README.md</code> e <code>supabase/README.md</code>. A service role key nunca é usada no navegador.</p>
      </div>
    </div>
  );
}
