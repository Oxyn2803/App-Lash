import Link from "next/link";
import { Database, Download, HardDriveDownload, LogOut, ShieldCheck, Smartphone, UserRound } from "lucide-react";
import { requireSession } from "@/lib/auth";
import { dataMode } from "@/lib/db";
import { getSnapshot } from "@/lib/services/snapshot";
import { PageHeader, SectionTitle } from "@/components/page-header";
import { SettingsForm } from "@/components/forms/settings-form";
import { ExportButton } from "@/components/action-buttons";
import { ThemeToggle } from "@/components/theme-toggle";
import { logoutAction } from "@/app/actions";
import { Badge } from "@/components/ui/misc";

export const dynamic = "force-dynamic";
export const metadata = { title: "Configurações" };

export default async function ConfiguracoesPage() {
  const session = await requireSession();
  const { settings } = await getSnapshot();
  const mode = dataMode();
  return (
    <>
      <PageHeader eyebrow="Sistema" title="Configurações" description="Preferências, regras de negócio e dados da conta." />
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2"><SettingsForm settings={settings} /></div>
        <div className="space-y-5">
          <section className="card p-5">
            <SectionTitle title="Conta" description="Acesso administrativo único" />
            <div className="space-y-3 text-sm">
              <div className="rounded-xl bg-[var(--surface-2)] p-3"><p className="text-xs text-[var(--muted)]">E-mail autorizado</p><p className="mt-0.5 break-all font-medium">{session.email}</p></div>
              <div className="flex items-center justify-between"><span className="text-[var(--muted)]">Autenticação</span><Badge tone="success"><ShieldCheck size={11} /> {mode === "supabase" ? "Supabase Auth" : "Modo local"}</Badge></div>
              <div className="flex items-center justify-between"><span className="text-[var(--muted)]">Banco de dados</span><Badge tone="primary"><Database size={11} /> {mode === "supabase" ? "Supabase PostgreSQL" : "Arquivo local"}</Badge></div>
              <div className="flex items-center justify-between"><span className="text-[var(--muted)]">Tema</span><ThemeToggle /></div>
            </div>
            <form action={logoutAction} className="mt-4"><button className="btn btn-outline w-full"><LogOut size={16} /> Sair da conta</button></form>
          </section>

          <section className="card p-5">
            <SectionTitle title="Backup e exportação" description="Seus dados, quando precisar" />
            <p className="text-sm text-[var(--muted)]">Exporte todas as tabelas em JSON para guardar uma cópia ou migrar de ambiente. Lançamentos financeiros nunca são excluídos definitivamente.</p>
            <div className="mt-4"><ExportButton /></div>
            <div className="mt-4 flex items-start gap-2 rounded-xl bg-[var(--surface-2)] p-3 text-xs text-[var(--muted)]">
              <HardDriveDownload size={15} className="mt-0.5 shrink-0" />
              <p>Recomendação: ative os backups automáticos do plano Supabase e exporte periodicamente por aqui.</p>
            </div>
          </section>

          <section className="card p-5">
            <SectionTitle title="Preços" description="Catálogo de serviços" />
            <p className="text-sm text-[var(--muted)]">Aplicações, manutenções e remoção são cadastradas e ajustadas na área de Serviços. O preço de cada atendimento já realizado fica preservado no histórico.</p>
            <Link href="/servicos" className="btn btn-outline mt-4 w-full">Gerenciar preços</Link>
          </section>

          <section className="card p-5">
            <SectionTitle title="Instalar no iPhone" description="PWA na tela de início" />
            <ol className="space-y-2 text-sm text-[var(--muted)]">
              <li className="flex gap-2"><Smartphone size={15} className="mt-0.5 shrink-0 text-[var(--primary)]" /><span>Abra o sistema no Safari.</span></li>
              <li className="flex gap-2"><Download size={15} className="mt-0.5 shrink-0 text-[var(--primary)]" /><span>Toque em <strong className="text-[var(--foreground)]">Compartilhar</strong> e depois em <strong className="text-[var(--foreground)]">Adicionar à Tela de Início</strong>.</span></li>
              <li className="flex gap-2"><UserRound size={15} className="mt-0.5 shrink-0 text-[var(--primary)]" /><span>Use o ícone instalado para acessar em tela cheia.</span></li>
            </ol>
          </section>
        </div>
      </div>
    </>
  );
}
