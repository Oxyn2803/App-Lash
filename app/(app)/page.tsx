import Link from "next/link";
import { ArrowRight, CalendarDays, Crown, Heart, Sparkles, TrendingDown, TrendingUp, Users, Wallet, Timer } from "lucide-react";
import { getSnapshot } from "@/lib/services/snapshot";
import { dashboardData, resolvePeriod } from "@/lib/services/metrics";
import { formatBRL } from "@/lib/money";
import { fmtDate, fmtLongDate, todayISO } from "@/lib/dates";
import { APPOINTMENT_TYPE_LABEL, LOCATION_LABEL, STATUS_LABEL, type Appointment } from "@/lib/types";
import { PageHeader, SectionTitle } from "@/components/page-header";
import { Kpi, MoneyRow } from "@/components/kpi";
import { PeriodPicker } from "@/components/period-picker";
import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/misc";
import { ClientForm } from "@/components/forms/client-form";
import { AppointmentForm } from "@/components/forms/appointment-form";
import { ReturnMessage } from "@/components/return-message";
import { readParams, type SearchParams } from "@/lib/search-params";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dashboard" };

export default async function DashboardPage({ searchParams }: { searchParams: SearchParams }) {
  const p = await readParams(searchParams);
  const period = resolvePeriod(p.periodo, p.de, p.ate);
  const s = await getSnapshot();
  const d = dashboardData(s, period);
  const { summary } = d;
  const sorted = (a: Appointment[]) => a.slice().sort((x, y) => `${x.date}${x.start_time}`.localeCompare(`${y.date}${y.start_time}`));

  return (
    <>
      <PageHeader eyebrow="Visão geral" title={`Olá, ${s.settings.professional_name.split(" ")[0]}`}
        description={`${fmtLongDate(todayISO())} · ${period.label}`}
        actions={<PeriodPicker period={period.key} />} />

      <div className="mb-6 flex flex-wrap gap-2">
        <ClientForm />
        <AppointmentForm clients={s.clients} services={s.services} defaultDate={todayISO()} />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Faturamento" value={formatBRL(summary.faturamento)} icon={TrendingUp} hint="Receitas recebidas no período" />
        <Kpi label="Despesas" value={formatBRL(summary.despesasTotais)} icon={TrendingDown} tone="warning" hint="Diretas + gerais" />
        <Kpi label="Lucro estimado" value={formatBRL(summary.resultado)} icon={Wallet} tone="success" hint="Já descontada a parte do estúdio" />
        <Kpi label="Atendimentos" value={String(summary.atendimentos)} icon={CalendarDays} tone="neutral"
          hint={`${summary.aplicacoes} aplicações · ${summary.manutencoes} manutenções`} />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Aplicações" value={String(summary.aplicacoes)} icon={Sparkles} tone="primary" hint="Concluídas no período" />
        <Kpi label="Manutenções" value={String(summary.manutencoes)} icon={Heart} tone="warning" hint="Concluídas no período" />
        <Kpi label="Receita de aplicações" value={formatBRL(summary.receitaAplicacoes)} icon={TrendingUp} tone="success" />
        <Kpi label="Receita de manutenções" value={formatBRL(summary.receitaManutencoes)} icon={Wallet} tone="neutral"
          hint={`${d.clientesParaManutencao} cliente(s) para manutenção`} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-5">
        <section className="card lg:col-span-3 overflow-hidden">
          <div className="flex items-center justify-between gap-2 px-5 pt-5">
            <SectionTitle title="Próximos agendamentos" description="Confirmados e agendados" />
            <Link href="/agenda" className="text-xs font-semibold text-[var(--primary)] flex items-center gap-1">Ver agenda <ArrowRight size={13} /></Link>
          </div>
          {d.proximos.length === 0 ? <EmptyState title="Agenda livre" description="Nenhum agendamento futuro. Crie um novo atendimento para começar." /> : (
            <ul className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
              {sorted(d.proximos).map((a) => {
                const client = s.clients.find((c) => c.id === a.client_id);
                return (
                  <li key={a.id} className="flex items-center gap-3 px-5 py-3.5">
                    <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
                      <span className="text-sm font-bold leading-none tabular">{a.date.slice(8)}</span>
                      <span className="text-[9px] uppercase">{fmtDate(a.date, "MMM").replace(".", "")}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{client?.full_name ?? "Cliente"}</p>
                      <p className="truncate text-xs text-[var(--muted)]">{APPOINTMENT_TYPE_LABEL[a.appointment_type]} · {a.service_name} · {a.start_time} · {LOCATION_LABEL[a.location]}</p>
                    </div>
                    <Badge tone={a.status === "confirmado" ? "success" : "primary"}>{STATUS_LABEL[a.status]}</Badge>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="card p-5 lg:col-span-2">
          <SectionTitle title="Resultado do período" description={period.label} />
          <div className="divide-y divide-[var(--border)]">
            <MoneyRow label="Faturamento bruto" value={formatBRL(summary.faturamento)} tone="success" />
            <MoneyRow label="Parte do estúdio" value={`− ${formatBRL(summary.parteEstudio)}`} />
            <MoneyRow label="Custos diretos" value={`− ${formatBRL(summary.custosDiretos)}`} />
            <MoneyRow label="Despesas gerais" value={`− ${formatBRL(summary.despesasGerais)}`} />
            <div className="hairline" />
            <MoneyRow label="Resultado estimado" value={formatBRL(summary.resultado)} strong />
          </div>
          <p className="mt-3 text-xs leading-relaxed text-[var(--muted)]">Cortesias não entram como receita. Despesas gerais não são descontadas de cada atendimento individualmente.</p>
        </section>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="card overflow-hidden">
          <div className="px-5 pt-5"><SectionTitle title="Atendimentos pendentes" description="Agendamentos passados que ainda aguardam conclusão" /></div>
          {d.pendentes.length === 0 ? <EmptyState title="Tudo em dia" description="Não há atendimentos aguardando conclusão." /> : (
            <ul className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
              {sorted(d.pendentes).map((a) => (
                <li key={a.id} className="flex items-center gap-3 px-5 py-3">
                  <Timer size={17} className="shrink-0 text-[var(--warning)]" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{s.clients.find((c) => c.id === a.client_id)?.full_name ?? "Cliente"}</p>
                    <p className="text-xs text-[var(--muted)]">{fmtDate(a.date)} · {a.start_time} · {APPOINTMENT_TYPE_LABEL[a.appointment_type]} · {a.service_name}</p>
                  </div>
                  <Link href={`/agenda?data=${a.date}`} className="btn btn-sm btn-outline">Resolver</Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card overflow-hidden">
          <div className="px-5 pt-5"><SectionTitle title="Manutenção e retorno" description={`Janela de ${s.settings.return_min_days} a ${s.settings.return_max_days} dias · ${d.clientesParaManutencao} cliente(s) · nenhum agendamento ou mensagem é criado automaticamente`} /></div>
          {d.retorno.length === 0 ? <EmptyState title="Nenhuma cliente na janela" description="As clientes que precisam de retorno aparecerão aqui." /> : (
            <ul className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
              {d.retorno.slice(0, 8).map((r) => (
                <li key={r.client.id} className="flex flex-wrap items-center gap-2 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <Link href={`/clientes/${r.client.id}`} className="truncate text-sm font-medium hover:underline">{r.client.full_name}</Link>
                    <p className="text-xs text-[var(--muted)]">{r.client.phone ?? "Sem WhatsApp"} · {r.ultimoProcedimento.service_name} · {fmtDate(r.ultimoProcedimento.date)} · {r.dias} dias</p>
                    <p className="text-xs text-[var(--muted)]">Manutenção sugerida: <strong className="tabular text-[var(--foreground)]">{r.precoManutencaoSugerido ? formatBRL(r.precoManutencaoSugerido) : "Não configurada"}</strong></p>
                  </div>
                  <Badge tone={r.situacao === "atrasada" ? "danger" : "warning"}>{r.situacao === "atrasada" ? "Atrasada" : "Na janela"}</Badge>
                  <ReturnMessage clientName={r.client.full_name} phone={r.client.phone} days={r.dias} template={s.settings.maintenance_message}
                    technique={r.ultimoProcedimento.service_name} suggestedPrice={r.precoManutencaoSugerido} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <QuickLink href="/clientes" icon={Users} title="Clientes" text="Cadastros e históricos" />
        <QuickLink href="/financeiro" icon={Wallet} title="Financeiro" text="Receitas, despesas e resultado" />
        <QuickLink href="/fidelidade" icon={Crown} title="Fidelidade" text="Progresso e indicações" />
      </div>
    </>
  );
}

function QuickLink({ href, icon: Icon, title, text }: { href: string; icon: React.ComponentType<{ size?: number; className?: string }>; title: string; text: string }) {
  return (
    <Link href={href} className="card flex items-center gap-3 p-4 transition-colors hover:bg-[var(--surface-2)]">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]"><Icon size={18} /></span>
      <span className="min-w-0"><span className="block text-sm font-semibold">{title}</span><span className="block truncate text-xs text-[var(--muted)]">{text}</span></span>
      <ArrowRight size={16} className="ml-auto text-[var(--muted)]" />
    </Link>
  );
}
