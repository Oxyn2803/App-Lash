import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Cake, CalendarDays, Crown, Gift, Heart, MessageCircle, Phone, Sparkles, UserRound, Wallet } from "lucide-react";
import { getSnapshot } from "@/lib/services/snapshot";
import { clientProfile } from "@/lib/services/metrics";
import { fmtDate, daysSince } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { whatsappLink } from "@/lib/utils";
import { APPOINTMENT_TYPE_LABEL, LOCATION_LABEL, PAYMENT_LABEL, STATUS_LABEL, type Appointment } from "@/lib/types";
import { PageHeader, SectionTitle } from "@/components/page-header";
import { Badge } from "@/components/ui/misc";
import { EmptyState } from "@/components/empty-state";
import { ClientForm } from "@/components/forms/client-form";
import { AppointmentForm } from "@/components/forms/appointment-form";
import { ActionButton } from "@/components/action-buttons";
import { setClientStatusAction, redeemCreditAction } from "@/app/actions";


export const dynamic = "force-dynamic";
export const metadata = { title: "Perfil da cliente" };

export default async function ClientProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await getSnapshot();
  const client = s.clients.find((c) => c.id === id);
  const profile = clientProfile(s, id);
  if (!client || !profile) notFound();
  const wa = whatsappLink(client.phone);
  const { loyalty } = profile;
  const percent = loyalty ? Math.min(100, (loyalty.progresso / loyalty.threshold) * 100) : 0;

  return (
    <>
      <Link href="/clientes" className="mb-4 inline-flex items-center gap-1.5 text-sm text-[var(--muted)] hover:text-[var(--foreground)]"><ArrowLeft size={15} /> Voltar para clientes</Link>
      <PageHeader eyebrow="Perfil" title={client.full_name}
        description={`Cliente desde ${fmtDate(client.joined_at)}`}
        actions={<>
          <ClientForm client={client} />
          <ActionButton action={setClientStatusAction.bind(null, client.id, client.status === "ativo" ? "inativo" : "ativo")}
            label={client.status === "ativo" ? "Arquivar" : "Reativar"} variant="outline"
            confirmMessage={client.status === "ativo" ? "Arquivar esta cliente? Ela sairá das listas ativas." : undefined}
            successMessage={client.status === "ativo" ? "Cliente arquivada." : "Cliente reativada."} />
        </>} />

      <div className="mb-5 flex flex-wrap gap-2">
        <Badge tone={client.status === "ativo" ? "success" : "neutral"}>{client.status === "ativo" ? "Ativa" : "Arquivada"}</Badge>
        {client.preferred_effect && <Badge tone="primary"><Sparkles size={11} /> {client.preferred_effect}</Badge>}
        {client.preferred_mapping && <Badge><Heart size={11} /> Mapeamento {client.preferred_mapping}</Badge>}
        {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-outline"><MessageCircle size={14} /> WhatsApp</a>}
        <AppointmentForm clients={s.clients} services={s.services} defaultClientId={client.id} />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Total pago" value={formatBRL(profile.totalPago)} icon={Wallet} />
        <Stat label="Atendimentos" value={String(profile.appointments.filter((a) => a.status === "concluido").length)} icon={CalendarDays} />
        <Stat label="Última aplicação" value={profile.ultimaAplicacao ? fmtDate(profile.ultimaAplicacao.date) : "—"} icon={Sparkles} />
        <Stat label="Última manutenção" value={profile.ultimaManutencao ? fmtDate(profile.ultimaManutencao.date) : "—"} icon={Heart} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <section className="card p-5 lg:col-span-2">
          <SectionTitle title="Informações cadastrais" />
          <dl className="grid gap-3 sm:grid-cols-2">
            <Info icon={Phone} label="Telefone / WhatsApp" value={client.phone || "Não informado"} />
            <Info icon={Cake} label="Nascimento" value={client.birth_date ? fmtDate(client.birth_date) : "Não informado"} />
            <Info icon={UserRound} label="Status" value={client.status === "ativo" ? "Ativa" : "Arquivada"} />
            <Info icon={CalendarDays} label="Último procedimento" value={daysSince(profile.ultimaAplicacao?.date ?? profile.ultimaManutencao?.date ?? null) !== null
              ? `${daysSince(profile.ultimaAplicacao?.date ?? profile.ultimaManutencao?.date ?? null)} dias` : "—"} />
            <Info icon={CalendarDays} label="Próxima manutenção prevista" value={profile.proximaManutencaoPrevista
              ? `${fmtDate(profile.proximaManutencaoPrevista)} (janela de ${s.settings.return_min_days} a ${s.settings.return_max_days} dias)` : "Sem procedimento registrado"} />
          </dl>
          {client.notes && <div className="mt-4 rounded-xl bg-[var(--surface-2)] p-3 text-sm text-[var(--muted)]"><strong className="text-[var(--foreground)]">Observações: </strong>{client.notes}</div>}
        </section>

        <section className="card p-5">
          <SectionTitle title="Fidelidade" description={s.settings.loyalty_enabled ? `A cada ${loyalty?.threshold ?? s.settings.loyalty_threshold} aplicações pagas` : "Programa desativado"} />
          <div className="flex items-baseline gap-1">
            <span className="font-display text-3xl tabular">{loyalty?.progresso ?? 0}</span>
            <span className="text-lg text-[var(--muted)]">/ {loyalty?.threshold ?? s.settings.loyalty_threshold}</span>
          </div>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-[var(--surface-2)]">
            <div className="h-full rounded-full bg-[var(--primary)] transition-all" style={{ width: `${percent}%` }} />
          </div>
          <p className="mt-2 text-xs text-[var(--muted)]">{loyalty?.contagens ?? 0} aplicações pagas contabilizadas · {loyalty?.creditos ?? 0} crédito(s) gerado(s)</p>
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-[var(--primary-soft)] px-3 py-2.5 text-sm text-[var(--primary)]">
            <Gift size={17} /> <strong>{loyalty?.disponiveis ?? 0}</strong> aplicação(ões) gratuita(s) disponível(is)
          </div>
          <Link href="/fidelidade" className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary)]"><Crown size={13} /> Ver programa completo</Link>
        </section>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="card overflow-hidden">
          <div className="px-5 pt-5"><SectionTitle title="Histórico de fidelidade" description="Contagens, créditos e resgates" /></div>
          {!loyalty?.historico.length ? <EmptyState title="Sem registros" description="Aplicações pagas aparecerão aqui." /> : (
            <ul className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
              {loyalty.historico.map((r) => (
                <li key={r.id} className="flex items-center gap-3 px-5 py-3">
                  <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${r.kind === "credito" ? "bg-[var(--primary-soft)] text-[var(--primary)]" : "bg-[var(--surface-2)] text-[var(--muted)]"}`}>
                    {r.kind === "credito" ? <Gift size={15} /> : <Sparkles size={15} />}
                  </span>
                  <div className="min-w-0 flex-1"><p className="truncate text-sm">{r.description}</p><p className="text-xs text-[var(--muted)]">{fmtDate(r.created_at.slice(0, 10))}</p></div>
                  {r.kind === "credito" && (r.used_at
                    ? <Badge tone="success">Utilizado</Badge>
                    : <ActionButton action={redeemCreditAction.bind(null, client.id, r.id)} label="Resgatar" variant="outline" confirmMessage="Marcar este crédito como utilizado?" successMessage="Crédito resgatado." />)}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card overflow-hidden">
          <div className="px-5 pt-5"><SectionTitle title="Indicações" description="Quem indicou e quem foi indicada" /></div>
          {profile.referrals.asReferrer.length + profile.referrals.asReferred.length === 0 ? <EmptyState title="Sem indicações" description="Registre indicações na área de Fidelidade." /> : (
            <ul className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
              {profile.referrals.asReferrer.map((r) => (
                <li key={r.id} className="flex items-center gap-3 px-5 py-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)]"><UserRound size={15} /></span>
                  <div className="min-w-0 flex-1"><p className="truncate text-sm">Indicou {s.clients.find((c) => c.id === r.referred_client_id)?.full_name ?? "cliente"}</p><p className="text-xs text-[var(--muted)]">{fmtDate(r.date)}</p></div>
                  <Badge tone={r.status === "valida" ? "success" : r.status === "cancelada" ? "danger" : "warning"}>{r.status === "valida" ? "Válida" : r.status === "cancelada" ? "Cancelada" : "Pendente"}</Badge>
                </li>
              ))}
              {profile.referrals.asReferred.map((r) => (
                <li key={r.id} className="flex items-center gap-3 px-5 py-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--surface-2)] text-[var(--muted)]"><UserRound size={15} /></span>
                  <div className="min-w-0 flex-1"><p className="truncate text-sm">Indicada por {s.clients.find((c) => c.id === r.referrer_client_id)?.full_name ?? "cliente"}</p><p className="text-xs text-[var(--muted)]">{fmtDate(r.date)}</p></div>
                  <Badge tone={r.status === "valida" ? "success" : "warning"}>{r.status === "valida" ? "Válida" : "Pendente"}</Badge>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="mt-5">
        <SectionTitle title="Histórico de atendimentos" description="Agrupado por tipo · valores preservados mesmo após alterações no catálogo" />
        <div className="grid gap-4 lg:grid-cols-2">
          <HistoryGroup title="Aplicações completas" rows={profile.aplicacoes} empty="Nenhuma aplicação registrada." />
          <HistoryGroup title="Manutenções" rows={profile.manutencoes} empty="Nenhuma manutenção registrada." />
          <HistoryGroup title="Remoções" rows={profile.remocoes} empty="Nenhuma remoção registrada." />
          <HistoryGroup title="Cortesias / aplicações gratuitas" rows={profile.cortesias} empty="Nenhuma cortesia registrada." />
        </div>
      </section>

      <section className="mt-5">
        <SectionTitle title="Valores pagos" description="Histórico financeiro completo de receitas desta cliente" />
        {profile.transactions.length === 0 ? <div className="card"><EmptyState title="Nenhum pagamento" description="Os pagamentos registrados na conclusão aparecerão aqui." /></div> : (
          <div className="card overflow-hidden"><ul className="divide-y divide-[var(--border)]">
            {profile.transactions.map((t) => (
              <li key={t.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                <span className="min-w-0 flex-1"><span className="block truncate">{t.description}</span><span className="text-xs text-[var(--muted)]">{fmtDate(t.date)} · {t.appointment_type ? APPOINTMENT_TYPE_LABEL[t.appointment_type] : "Outros"} · {t.payment_method ? PAYMENT_LABEL[t.payment_method] : "—"}</span></span>
                <strong className="tabular text-[var(--success)]">{formatBRL(t.amount)}</strong>
              </li>
            ))}
          </ul></div>
        )}
      </section>
    </>
  );
}

function Stat({ label, value, icon: Icon }: { label: string; value: string; icon: React.ComponentType<{ size?: number; className?: string }> }) {
  return <div className="card p-4"><div className="flex items-center gap-2 text-[var(--muted)]"><Icon size={15} /><span className="text-xs">{label}</span></div><p className="mt-2 font-display text-xl leading-tight tabular">{value}</p></div>;
}
function Info({ icon: Icon, label, value }: { icon: React.ComponentType<{ size?: number }>; label: string; value: string }) {
  return <div className="rounded-xl bg-[var(--surface-2)] p-3"><div className="flex items-center gap-1.5 text-xs text-[var(--muted)]"><Icon size={13} /> {label}</div><p className="mt-1 text-sm font-medium">{value}</p></div>;
}

function HistoryGroup({ title, rows, empty }: { title: string; rows: Appointment[]; empty: string }) {
  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-5 py-3">
        <h3 className="font-display text-base">{title}</h3>
        <Badge tone="primary">{rows.length}</Badge>
      </div>
      {rows.length === 0 ? <div className="px-5 pb-5 text-xs text-[var(--muted)]">{empty}</div> : (
        <ul className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
          {rows.map((a) => (
            <li key={a.id} className="px-5 py-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium tabular">{fmtDate(a.date)}</span>
                <Badge tone={a.appointment_type === "maintenance" ? "warning" : a.appointment_type === "complimentary" ? "success" : "primary"}>
                  {APPOINTMENT_TYPE_LABEL[a.appointment_type]}
                </Badge>
                <Badge tone={a.status === "concluido" ? "success" : a.status === "cancelado" || a.status === "nao_compareceu" ? "danger" : "neutral"}>
                  {STATUS_LABEL[a.status]}
                </Badge>
                <strong className="ml-auto tabular">{formatBRL(a.is_courtesy ? "0.00" : a.paid_amount ?? "0.00")}</strong>
              </div>
              <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-[var(--muted)]">
                <span>Técnica: {a.service_name}</span>
                <span>{LOCATION_LABEL[a.location]}</span>
                <span>{a.start_time}–{a.end_time}</span>
                {a.is_courtesy && <span>Sem receita</span>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
