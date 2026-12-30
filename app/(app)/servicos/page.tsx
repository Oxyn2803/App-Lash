import { Layers, Sparkles, Clock3, Info, TriangleAlert } from "lucide-react";
import { getSnapshot } from "@/lib/services/snapshot";
import { formatBRL } from "@/lib/money";
import { KIND_LABEL, MAPPING_OPTIONS, type ServiceKind } from "@/lib/types";
import { PageHeader, SectionTitle } from "@/components/page-header";
import { Badge } from "@/components/ui/misc";
import { ServiceForm } from "@/components/forms/service-form";
import { ActionButton } from "@/components/action-buttons";
import { setServiceActiveAction } from "@/app/actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Serviços" };

export default async function ServicosPage() {
  const s = await getSnapshot();
  const groups: ServiceKind[] = ["aplicacao", "manutencao", "remocao"];
  return (
    <>
      <PageHeader eyebrow="Catálogo" title="Serviços" description="Preços iniciais editáveis, manutenções e remoção."
        actions={<ServiceForm />} />
      <div className="mb-5 flex items-start gap-2 rounded-2xl border border-[var(--border)] bg-[var(--primary-soft)] px-4 py-3 text-sm text-[var(--primary)]">
        <Info size={16} className="mt-0.5 shrink-0" />
        <p>Cada técnica tem preços <strong>independentes</strong> de aplicação completa e manutenção; a manutenção nunca usa o preço da aplicação. O valor combinado fica preservado no histórico mesmo após alterações no catálogo. Efeitos Boneca, Gatinho e Fox Eyes são opções de <strong>mapeamento</strong>.</p>
      </div>
      {groups.map((kind) => {
        const list = s.services.filter((v) => v.kind === kind).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
        return (
          <section key={kind} className="mb-6">
            <SectionTitle title={{ aplicacao: "Aplicações", manutencao: "Manutenções (legado)", remocao: "Remoções" }[kind]}
              description={kind === "aplicacao" ? "Técnicas com preço de aplicação e de manutenção" : kind === "manutencao" ? "Catálogo antigo, mantido apenas para histórico" : "Serviços de remoção"} />
            {list.length === 0 ? <div className="card px-5 py-8 text-center text-sm text-[var(--muted)]">Nenhum serviço nesta categoria. Cadastre um novo serviço.</div> : (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {list.map((svc) => (
                  <div key={svc.id} className="card flex flex-col p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]"><Sparkles size={16} /></span>
                        <div><p className="font-display text-base leading-tight">{svc.name}</p><Badge tone={svc.active ? "success" : "neutral"}>{svc.active ? "Ativo" : "Inativo"}</Badge></div>
                      </div>
                      <p className="font-display text-xl tabular whitespace-nowrap">{formatBRL(svc.price)}</p>
                    </div>
                    {svc.kind === "aplicacao" && (
                      <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-[var(--surface-2)] px-3 py-2 text-xs">
                        <span className="text-[var(--muted)]">Manutenção:</span>
                        {svc.maintenance_price
                          ? <strong className="tabular text-[var(--foreground)]">{formatBRL(svc.maintenance_price)}</strong>
                          : <Badge tone="warning"><TriangleAlert size={11} /> Não configurado</Badge>}
                      </div>
                    )}
                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--muted)]">
                      <span className="flex items-center gap-1"><Clock3 size={12} /> {svc.duration_minutes} min</span>
                      <span className="flex items-center gap-1"><Layers size={12} /> {KIND_LABEL[svc.kind]}</span>
                    </div>
                    {svc.notes && <p className="mt-2 text-xs text-[var(--muted)]">{svc.notes}</p>}
                    <div className="mt-4 flex gap-2 border-t border-[var(--border)] pt-3">
                      <ServiceForm service={svc} />
                      <ActionButton action={setServiceActiveAction.bind(null, svc.id, !svc.active)} label={svc.active ? "Desativar" : "Ativar"} variant="ghost"
                        successMessage={svc.active ? "Serviço desativado." : "Serviço ativado."} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      })}
      <section className="card p-5">
        <SectionTitle title="Mapeamentos disponíveis" description="Usados nas preferências das clientes" />
        <div className="flex flex-wrap gap-2">{MAPPING_OPTIONS.map((m) => <Badge key={m} tone="primary">{m}</Badge>)}</div>
      </section>
    </>
  );
}
