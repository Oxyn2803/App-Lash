import Link from "next/link";
import { Crown, Gift, Info, MessageCircle, Sparkles, UserRoundPlus, Users } from "lucide-react";
import { getSnapshot } from "@/lib/services/snapshot";
import { loyaltyProgress, returnClients } from "@/lib/services/metrics";
import { fmtDate } from "@/lib/dates";
import { APPOINTMENT_TYPE_LABEL } from "@/lib/types";
import { formatBRL } from "@/lib/money";
import { PageHeader, SectionTitle } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/misc";
import { ActionButton } from "@/components/action-buttons";
import { redeemCreditAction, setReferralStatusAction } from "@/app/actions";
import { ReferralForm } from "@/components/forms/referral-form";
import { ReturnMessage } from "@/components/return-message";
import { readParams, type SearchParams } from "@/lib/search-params";

export const dynamic = "force-dynamic";
export const metadata = { title: "Fidelidade" };

export default async function FidelidadePage({ searchParams }: { searchParams: SearchParams }) {
  const p = await readParams(searchParams);
  const s = await getSnapshot();
  const clients = s.clients.filter((c) => c.status === "ativo").sort((a, b) => a.full_name.localeCompare(b.full_name, "pt-BR"));
  const progress = clients.map((c) => loyaltyProgress(s, c.id)).filter((x) => x !== null);
  const creditos = s.loyalty_records.filter((r) => r.kind === "credito").sort((a, b) => b.created_at.localeCompare(a.created_at));
  const disponiveis = creditos.filter((c) => !c.used_at).length;
  const retorno = returnClients(s).filter((r) => r.situacao !== "recente");
  const janela = ["na-janela", "atrasada"].includes(p.janela) ? p.janela : "todos";
  const retornoFiltrado = janela === "todos" ? retorno : retorno.filter((r) => r.situacao === janela);
  const validas = s.referrals.filter((r) => r.status === "valida").length;

  return (
    <>
      <PageHeader eyebrow="Relacionamento" title="Fidelidade & Indicações" description="Progresso, créditos, retornos e indicações." />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MiniStat label="Meta" value={`${s.settings.loyalty_threshold} aplicações`} icon={Crown} />
        <MiniStat label="Créditos disponíveis" value={String(disponiveis)} icon={Gift} />
        <MiniStat label="Indicações válidas" value={String(validas)} icon={UserRoundPlus} />
        <MiniStat label="Clientes na janela de retorno" value={String(retorno.length)} icon={Users} />
      </div>

      <div className="mt-5 flex items-start gap-2 rounded-2xl border border-[var(--border)] bg-[var(--primary-soft)] px-4 py-3 text-sm text-[var(--primary)]">
        <Info size={16} className="mt-0.5 shrink-0" />
        <p><strong>Regra:</strong> a cada {s.settings.loyalty_threshold} aplicações completas pagas, a cliente ganha uma aplicação gratuita. Somente aplicações pagas contam — manutenções e cortesias não contam, não desbloqueiam recompensa e cada atendimento é contado uma única vez. Manutenções continuam gerando receita normalmente.</p>
      </div>

      <section className="mt-5">
        <SectionTitle title="Progresso por cliente" description="Toque no nome para abrir o perfil" />
        {progress.length === 0 ? <div className="card"><EmptyState title="Sem clientes ativas" description="Cadastre clientes para acompanhar a fidelidade." /></div> : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {progress.map((p) => {
              const credit = s.loyalty_records.filter((r) => r.client_id === p.client.id && r.kind === "credito" && !r.used_at).sort((a, b) => a.created_at.localeCompare(b.created_at))[0];
              return (
                <div key={p.client.id} className="card p-4">
                  <div className="flex items-start justify-between gap-2">
                    <Link href={`/clientes/${p.client.id}`} className="font-display text-base hover:underline">{p.client.full_name}</Link>
                    <span className="font-display text-lg tabular">{p.progresso}/{p.threshold}</span>
                  </div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--surface-2)]"><div className="h-full rounded-full bg-[var(--primary)]" style={{ width: `${(p.progresso / p.threshold) * 100}%` }} /></div>
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
                    <span>{p.contagens} aplicação(ões) paga(s)</span>
                    {p.disponiveis > 0 && <Badge tone="success"><Gift size={11} /> {p.disponiveis} gratuita(s)</Badge>}
                  </div>
                  {credit && <div className="mt-3 border-t border-[var(--border)] pt-3"><ActionButton action={redeemCreditAction.bind(null, p.client.id, credit.id)} label="Resgatar aplicação gratuita" variant="outline" confirmMessage="Marcar este crédito como utilizado?" successMessage="Crédito resgatado." /></div>}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="card overflow-hidden">
          <div className="px-5 pt-5"><SectionTitle title="Histórico de créditos" description="Geração e resgate de recompensas" /></div>
          {creditos.length === 0 ? <EmptyState title="Nenhum crédito ainda" description="Os créditos aparecem automaticamente ao atingir a meta." /> : (
            <ul className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
              {creditos.map((r) => (
                <li key={r.id} className="flex items-center gap-3 px-5 py-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)]"><Gift size={15} /></span>
                  <div className="min-w-0 flex-1"><p className="truncate text-sm">{s.clients.find((c) => c.id === r.client_id)?.full_name ?? "Cliente"}</p><p className="text-xs text-[var(--muted)]">{fmtDate(r.created_at.slice(0, 10))} · {r.description}</p></div>
                  <Badge tone={r.used_at ? "success" : "warning"}>{r.used_at ? "Utilizado" : "Disponível"}</Badge>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-5">
            <SectionTitle title="Indicações" description="Válidas após aplicação paga da nova cliente" />
            <ReferralForm clients={s.clients} />
          </div>
          <div className="mx-5 mb-4 rounded-xl bg-[var(--surface-2)] p-3 text-xs text-[var(--muted)]">
            {s.settings.referral_reward_enabled && s.settings.referral_reward_type !== "nenhum" ? (
              <>Benefício configurado: <strong className="text-[var(--foreground)]">{s.settings.referral_reward_type}</strong> de {formatBRL(s.settings.referral_reward_value)} · {s.settings.referral_reward_description || "sem descrição"}</>
            ) : "Nenhum benefício de indicação configurado. Nenhum desconto ou crédito é presumido pelo sistema."}
            {" "}<Link href="/configuracoes" className="font-semibold text-[var(--primary)]">Configurar</Link>
          </div>
          {s.referrals.length === 0 ? <EmptyState title="Sem indicações" description="Registre quem indicou e a nova cliente." /> : (
            <ul className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
              {s.referrals.sort((a, b) => b.date.localeCompare(a.date)).map((r) => (
                <li key={r.id} className="flex flex-wrap items-center gap-2 px-5 py-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--surface-2)] text-[var(--muted)]"><Sparkles size={15} /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm">{s.clients.find((c) => c.id === r.referrer_client_id)?.full_name ?? "Cliente"} → {s.clients.find((c) => c.id === r.referred_client_id)?.full_name ?? "Cliente"}</p>
                    <p className="text-xs text-[var(--muted)]">{fmtDate(r.date)} {r.reward_description ? `· ${r.reward_description}` : ""}</p>
                  </div>
                  <Badge tone={r.status === "valida" ? "success" : r.status === "cancelada" ? "danger" : "warning"}>
                    {r.status === "valida" ? "Válida" : r.status === "cancelada" ? "Cancelada" : "Pendente"}
                  </Badge>
                  {r.status === "pendente" && <ActionButton action={setReferralStatusAction.bind(null, r.id, "cancelada")} label="Cancelar" variant="ghost" successMessage="Indicação cancelada." />}
                  {r.status === "cancelada" && <ActionButton action={setReferralStatusAction.bind(null, r.id, "pendente")} label="Reabrir" variant="ghost" successMessage="Indicação reaberta." />}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card mt-5 overflow-hidden">
        <div className="px-5 pt-5"><SectionTitle title="Acompanhamento de manutenção" description={`Janela configurável de ${s.settings.return_min_days} a ${s.settings.return_max_days} dias · nenhum agendamento é criado e nenhuma mensagem é enviada automaticamente`} /></div>
        <div className="mx-5 mb-3 flex items-start gap-2 rounded-xl bg-[var(--surface-2)] p-3 text-xs text-[var(--muted)]">
          <Info size={14} className="mt-0.5 shrink-0" />
          <p>A decisão de entrar em contato é sempre da administradora. Use o botão de WhatsApp para abrir uma conversa com a mensagem pronta, editável antes do envio. <Link href="/configuracoes" className="font-semibold text-[var(--primary)]">Ajustar intervalo e mensagem</Link></p>
        </div>
        <div className="mx-5 mb-3 flex flex-wrap gap-2" role="group" aria-label="Filtrar por período de retorno">
          {[{ v: "todos", l: `Todas (${retorno.length})` }, { v: "na-janela", l: `Na janela (${retorno.filter((r) => r.situacao === "na-janela").length})` },
            { v: "atrasada", l: `Atrasadas (${retorno.filter((r) => r.situacao === "atrasada").length})` }].map((o) => (
            <Link key={o.v} href={o.v === "todos" ? "/fidelidade" : `/fidelidade?janela=${o.v}`}
              className={`btn btn-sm ${janela === o.v ? "btn-primary" : "btn-outline"}`}>{o.l}</Link>
          ))}
        </div>
        {retornoFiltrado.length === 0 ? <EmptyState title="Nenhuma cliente neste filtro" description={janela === "todos" ? "Todas as clientes estão fora da janela de retorno." : "Altere o filtro para ver outras clientes."} /> : (
          <ul className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
            {retornoFiltrado.map((r) => (
              <li key={r.client.id} className="flex flex-wrap items-center gap-2 px-5 py-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--warning-soft)] text-[var(--warning)]"><MessageCircle size={15} /></span>
                <div className="min-w-0 flex-1"><Link href={`/clientes/${r.client.id}`} className="truncate text-sm font-medium hover:underline">{r.client.full_name}</Link>
                  <p className="text-xs text-[var(--muted)]">WhatsApp: {r.whatsapp ?? "não cadastrado"}</p>
                  <p className="text-xs text-[var(--muted)]">Último: {APPOINTMENT_TYPE_LABEL[r.ultimoProcedimento.appointment_type]} · {r.ultimoProcedimento.service_name} · {fmtDate(r.ultimoProcedimento.date)} · {r.dias} dias</p>
                  <p className="text-xs text-[var(--muted)]">Manutenção sugerida: <strong className="tabular text-[var(--foreground)]">{r.precoManutencaoSugerido ? formatBRL(r.precoManutencaoSugerido) : "Não configurada"}</strong></p>
                </div>
                <Badge tone={r.situacao === "atrasada" ? "danger" : "warning"}>{r.situacao === "atrasada" ? "Atrasada" : "Na janela"}</Badge>
                <ReturnMessage clientName={r.client.full_name} phone={r.whatsapp} days={r.dias} template={s.settings.maintenance_message}
                  technique={r.ultimoProcedimento.service_name} suggestedPrice={r.precoManutencaoSugerido} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function MiniStat({ label, value, icon: Icon }: { label: string; value: string; icon: React.ComponentType<{ size?: number; className?: string }> }) {
  return <div className="card p-4"><div className="flex items-center gap-2 text-xs text-[var(--muted)]"><Icon size={14} /> {label}</div><p className="mt-2 font-display text-xl leading-tight tabular">{value}</p></div>;
}
