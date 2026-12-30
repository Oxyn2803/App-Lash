import { ArrowDownLeft, ArrowUpRight, BookOpen, Info, Landmark, ReceiptText, Wrench } from "lucide-react";
import { getSnapshot } from "@/lib/services/snapshot";
import { financialHistory, financialSummary, resolvePeriod, transactionAppointmentType } from "@/lib/services/metrics";
import { formatBRL } from "@/lib/money";
import { fmtDate } from "@/lib/dates";
import { APPOINTMENT_TYPE_LABEL, LOCATION_LABEL, PAYMENT_LABEL, type Transaction } from "@/lib/types";
import { PageHeader, SectionTitle } from "@/components/page-header";
import { Kpi, MoneyRow } from "@/components/kpi";
import { PeriodPicker } from "@/components/period-picker";
import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/misc";
import { TransactionForm } from "@/components/forms/transaction-form";
import { ActionButton, ExportButton } from "@/components/action-buttons";
import { voidTransactionAction } from "@/app/actions";
import { readParams, type SearchParams } from "@/lib/search-params";

export const dynamic = "force-dynamic";
export const metadata = { title: "Financeiro" };

export default async function FinanceiroPage({ searchParams }: { searchParams: SearchParams }) {
  const p = await readParams(searchParams);
  const period = resolvePeriod(p.periodo, p.de, p.ate);
  const s = await getSnapshot();
  const summary = financialSummary(s, period);
  const history = financialHistory(s, period).filter((t) => {
    if (p.tipo !== "todos" && t.type !== p.tipo) return false;
    if (p.atendimento === "todos") return true;
    const aptType = transactionAppointmentType(s, t);
    if (p.atendimento === "outros") return !aptType || !["application", "maintenance", "removal"].includes(aptType);
    return aptType === p.atendimento;
  });
  const filterHref = (atendimento: string, tipo = p.tipo) => {
    const params = new URLSearchParams({ periodo: period.key });
    if (tipo !== "todos") params.set("tipo", tipo);
    if (atendimento !== "todos") params.set("atendimento", atendimento);
    if (period.key === "personalizado" && p.de && p.ate) { params.set("de", p.de); params.set("ate", p.ate); }
    return `?${params.toString()}`;
  };

  return (
    <>
      <PageHeader eyebrow="Controle" title="Financeiro" description={`${period.label} · dados reais dos lançamentos`}
        actions={<><ExportButton /><TransactionForm appointments={s.appointments} defaultType="despesa" /></>} />
      <div className="mb-5"><PeriodPicker period={period.key} /></div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Faturamento bruto" value={formatBRL(summary.faturamento)} icon={ArrowUpRight} hint="Receitas efetivamente recebidas" />
        <Kpi label="Parte do estúdio" value={formatBRL(summary.parteEstudio)} icon={Landmark} tone="warning" hint={`${Number(s.settings.studio_percentage).toFixed(0)}% dos atendimentos no estúdio`} />
        <Kpi label="Despesas" value={formatBRL(summary.despesasTotais)} icon={ArrowDownLeft} tone="warning" hint={`${formatBRL(summary.custosDiretos)} diretos · ${formatBRL(summary.despesasGerais)} gerais`} />
        <Kpi label="Resultado estimado" value={formatBRL(summary.resultado)} icon={ReceiptText} tone="success" hint={`${summary.atendimentos} atendimento(s) concluído(s)`} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-5">
        <section className="card p-5 lg:col-span-2">
          <SectionTitle title="Composição do resultado" />
          <div className="divide-y divide-[var(--border)]">
            <MoneyRow label="Faturamento bruto" value={formatBRL(summary.faturamento)} tone="success" />
            <MoneyRow label="Parte do estúdio" value={`− ${formatBRL(summary.parteEstudio)}`} />
            <MoneyRow label="Custos diretos" value={`− ${formatBRL(summary.custosDiretos)}`} />
            <MoneyRow label="Despesas gerais" value={`− ${formatBRL(summary.despesasGerais)}`} />
            <div className="hairline" />
            <MoneyRow label="Resultado estimado" value={formatBRL(summary.resultado)} strong />
          </div>
          <div className="mt-4 border-t border-[var(--border)] pt-2">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">Receitas por tipo</p>
            <MoneyRow label={`Aplicações (${summary.aplicacoes})`} value={formatBRL(summary.receitaAplicacoes)} />
            <MoneyRow label={`Manutenções (${summary.manutencoes})`} value={formatBRL(summary.receitaManutencoes)} />
            <MoneyRow label={`Remoções (${summary.remocoes})`} value={formatBRL(summary.receitaRemocoes)} />
            <MoneyRow label="Outros" value={formatBRL(summary.receitaOutros)} />
          </div>
        </section>
        <section className="card p-5 lg:col-span-3">
          <SectionTitle title="Regras de cálculo" description="Confiabilidade financeira" />
          <ul className="space-y-2.5 text-sm text-[var(--muted)]">
            <li className="flex gap-2"><Info size={15} className="mt-0.5 shrink-0 text-[var(--primary)]" /><span><strong className="text-[var(--foreground)]">Em casa:</strong> a profissional recebe 100% do valor bruto. Resultado = valor recebido − custos de materiais do procedimento.</span></li>
            <li className="flex gap-2"><Landmark size={15} className="mt-0.5 shrink-0 text-[var(--primary)]" /><span><strong className="text-[var(--foreground)]">No estúdio:</strong> resultado = valor recebido − {Number(s.settings.studio_percentage).toFixed(0)}% do valor bruto combinado do atendimento − custos de materiais.</span></li>
            <li className="flex gap-2"><Wrench size={15} className="mt-0.5 shrink-0 text-[var(--primary)]" /><span><strong className="text-[var(--foreground)]">Despesas gerais</strong> (cola, cílios, transporte etc.) não são descontadas automaticamente de cada atendimento; entram apenas no resultado do período.</span></li>
            <li className="flex gap-2"><BookOpen size={15} className="mt-0.5 shrink-0 text-[var(--primary)]" /><span><strong className="text-[var(--foreground)]">Cortesias</strong> não são contabilizadas como receitas recebidas. Cancelamentos e ausências não geram receita.</span></li>
          </ul>
          <p className="mt-3 rounded-xl bg-[var(--surface-2)] p-3 text-xs text-[var(--muted)]">Exemplos de conferência: aplicação de R$ 100 no estúdio com R$ 10 de materiais → receita R$ 100, parte do estúdio R$ 50, resultado R$ 40. Manutenção de Volume Brasileiro (R$ 60) no estúdio → receita R$ 60, parte do estúdio R$ 30, receita da profissional antes dos materiais R$ 30; em casa → R$ 60 e R$ 0 de estúdio.</p>
        </section>
      </div>

      <section className="card mt-5 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-5">
          <SectionTitle title="Histórico financeiro" description={`${history.length} lançamento(s) no período`} />
          <div className="flex gap-1 rounded-xl bg-[var(--surface-2)] p-1">
            {[{ v: "todos", l: "Todos" }, { v: "receita", l: "Receitas" }, { v: "despesa", l: "Despesas" }].map((o) => (
              <a key={o.v} href={filterHref(p.atendimento, o.v)} className={`btn btn-sm ${p.tipo === o.v ? "btn-primary" : "btn-ghost"}`}>{o.l}</a>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5 px-5 pb-4">
          {[{ v: "todos", l: "Todos os tipos" }, { v: "application", l: "Aplicação" }, { v: "maintenance", l: "Manutenção" }, { v: "removal", l: "Remoção" }, { v: "outros", l: "Outros" }].map((o) => (
            <a key={o.v} href={filterHref(o.v)} className={`btn btn-sm ${p.atendimento === o.v ? "btn-primary" : "btn-outline"}`}>{o.l}</a>
          ))}
        </div>
        {history.length === 0 ? <EmptyState title="Nenhum lançamento" description="Conclua um atendimento ou registre uma receita/despesa manualmente. Verifique também os filtros." action={<TransactionForm appointments={s.appointments} />} /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead><tr className="border-y border-[var(--border)] bg-[var(--surface-2)] text-left text-xs uppercase tracking-wider text-[var(--muted)]">
                <th className="px-5 py-2.5 font-semibold">Data</th><th className="px-3 py-2.5 font-semibold">Descrição</th><th className="px-3 py-2.5 font-semibold">Categoria</th>
                <th className="px-3 py-2.5 font-semibold">Pagamento</th><th className="px-3 py-2.5 text-right font-semibold">Valor</th><th className="px-5 py-2.5 text-right font-semibold">Ações</th>
              </tr></thead>
              <tbody className="divide-y divide-[var(--border)]">
                {history.map((t) => <TransactionRow key={t.id} t={t} appointments={s.appointments} typeLabel={(() => { const at = transactionAppointmentType(s, t); return at ? APPOINTMENT_TYPE_LABEL[at] : null; })()} />)}
              </tbody>
            </table>
          </div>
        )}
        <p className="border-t border-[var(--border)] px-5 py-3 text-xs text-[var(--muted)]">Lançamentos estornados permanecem no histórico (sem exclusão definitiva) e não entram nos cálculos.</p>
      </section>
    </>
  );
}

function TransactionRow({ t, appointments, typeLabel }: { t: Transaction; appointments: import("@/lib/types").Appointment[]; typeLabel: string | null }) {
  const canEdit = !(t.appointment_id && t.type === "receita");
  return (
    <tr className={t.voided ? "opacity-50" : ""}>
      <td className="whitespace-nowrap px-5 py-3 text-xs tabular text-[var(--muted)]">{fmtDate(t.date)}</td>
      <td className="px-3 py-3">
        <p className={`max-w-[220px] truncate font-medium ${t.voided ? "line-through" : ""}`}>{t.description}</p>
        <div className="mt-1 flex flex-wrap gap-1">
          <Badge tone={t.type === "receita" ? "success" : "warning"}>{t.type === "receita" ? "Receita" : "Despesa"}</Badge>
          {typeLabel && <Badge tone="primary">{typeLabel}</Badge>}
          {t.cost_scope === "direto" && <Badge tone="primary">Custo direto</Badge>}
          {t.location && <Badge>{LOCATION_LABEL[t.location]}</Badge>}
          {t.voided && <Badge tone="danger">Estornado</Badge>}
        </div>
      </td>
      <td className="px-3 py-3 text-xs text-[var(--muted)]">{t.category}</td>
      <td className="px-3 py-3 text-xs text-[var(--muted)]">{t.payment_method ? PAYMENT_LABEL[t.payment_method] : "—"}</td>
      <td className={`whitespace-nowrap px-3 py-3 text-right font-semibold tabular ${t.type === "receita" ? "text-[var(--success)]" : "text-[var(--danger)]"}`}>
        {t.type === "receita" ? "+" : "−"} {formatBRL(t.amount)}
      </td>
      <td className="px-5 py-3">
        <div className="flex justify-end gap-1">
          {canEdit && !t.voided && <TransactionForm appointments={appointments} transaction={t} />}
          <ActionButton action={voidTransactionAction.bind(null, t.id, !t.voided)} label={t.voided ? "Reativar" : "Estornar"}
            variant="ghost" confirmMessage={t.voided ? undefined : "Estornar este lançamento? Ele deixará de entrar nos cálculos, mas permanecerá no histórico."}
            successMessage={t.voided ? "Lançamento reativado." : "Lançamento estornado."} />
        </div>
      </td>
    </tr>
  );
}
