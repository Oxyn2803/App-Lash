import "server-only";
import { add, fromCents, sum } from "@/lib/money";
import { appointmentResult, studioShareFor } from "@/lib/finance";
import { daysSince, fmtDate, isoDate, monthRange, parseDate, shiftDate, todayISO, weekRange } from "@/lib/dates";
import { STATUS_LABEL, type Appointment, type AppointmentType, type Client, type Referral, type Service, type Transaction } from "@/lib/types";
import type { Snapshot } from "./snapshot";
import { byId } from "./snapshot";

export type PeriodKey = "mes" | "semana" | "ano" | "personalizado";

export interface Period { from: string; to: string; label: string; key: PeriodKey }

export function resolvePeriod(key: string, from?: string, to?: string, base = todayISO()): Period {
  const [y] = base.split("-");
  if (key === "semana") {
    const [f, t] = weekRange(base);
    return { from: f, to: t, label: "Esta semana", key: "semana" };
  }
  if (key === "ano") return { from: `${y}-01-01`, to: `${y}-12-31`, label: `Ano de ${y}`, key: "ano" };
  if (key === "personalizado" && from && to) {
    return { from: from <= to ? from : to, to: from <= to ? to : from, label: "Período personalizado", key: "personalizado" };
  }
  const [f, t] = monthRange(base);
  return { from: f, to: t, label: "Este mês", key: "mes" };
}

export const inPeriod = (date: string, p: Period) => date >= p.from && date <= p.to;
export const activeTransactions = (t: Transaction) => !t.voided;
export const revenue = (t: Transaction) => activeTransactions(t) && t.type === "receita";
export const expense = (t: Transaction) => activeTransactions(t) && t.type === "despesa";

/** Tipo do lançamento: coluna nova, com fallback para a ligação com o atendimento (dados antigos). */
export function transactionAppointmentType(s: Snapshot, t: Transaction): AppointmentType | null {
  if (t.appointment_type) return t.appointment_type;
  if (!t.appointment_id) return null;
  return byId(s.appointments, t.appointment_id)?.appointment_type ?? null;
}

export interface FinancialSummary {
  faturamento: string;      // receitas recebidas (cortesias não entram)
  parteEstudio: string;     // derivada dos atendimentos concluídos no estúdio
  custosDiretos: string;    // despesas ligadas a um procedimento
  despesasGerais: string;   // despesas gerais (não descontadas por atendimento)
  despesasTotais: string;
  resultado: string;        // faturamento - parte do estúdio - custos diretos - despesas gerais
  atendimentos: number;
  aplicacoes: number;
  manutencoes: number;
  remocoes: number;
  receitaAplicacoes: string;
  receitaManutencoes: string;
  receitaRemocoes: string;
  receitaOutros: string;
}

function revenueForType(s: Snapshot, tx: Transaction[], type: AppointmentType | null): number {
  return sum(tx.filter(revenue).filter((t) => transactionAppointmentType(s, t) === type).map((t) => t.amount));
}

export function financialSummary(s: Snapshot, p: Period): FinancialSummary {
  const tx = s.transactions.filter((t) => inPeriod(t.date, p));
  const receitas = tx.filter(revenue);
  const despesas = tx.filter(expense);
  const concluidos = s.appointments.filter((a) => a.status === "concluido" && inPeriod(a.date, p));
  // Usa o valor histórico gravado na conclusão (não recalcula com o percentual atual) e
  // somente quando ainda existe receita ativa vinculada: cortesias e receitas estornadas
  // não podem gerar "parte do estúdio" sem contrapartida de faturamento.
  const comReceitaAtiva = new Set(
    s.transactions.filter(revenue).map((t) => t.appointment_id).filter((id): id is string => Boolean(id)),
  );
  const parteEstudio = sum(
    concluidos
      .filter((a) => !a.is_courtesy && comReceitaAtiva.has(a.id))
      .map((a) => a.studio_share ?? studioShareFor(a, s.settings.studio_percentage)),
  );
  const diretos = sum(despesas.filter((t) => t.cost_scope === "direto").map((t) => t.amount));
  const gerais = sum(despesas.filter((t) => t.cost_scope !== "direto").map((t) => t.amount));
  const faturamento = sum(receitas.map((t) => t.amount));
  const aplicacoesRevenue = revenueForType(s, tx, "application");
  const manutencoesRevenue = revenueForType(s, tx, "maintenance");
  const remocoesRevenue = revenueForType(s, tx, "removal");
  return {
    faturamento: fromCents(faturamento),
    parteEstudio: fromCents(parteEstudio),
    custosDiretos: fromCents(diretos),
    despesasGerais: fromCents(gerais),
    despesasTotais: fromCents(diretos + gerais),
    resultado: fromCents(faturamento - parteEstudio - diretos - gerais),
    atendimentos: concluidos.length,
    aplicacoes: concluidos.filter((a) => a.appointment_type === "application").length,
    manutencoes: concluidos.filter((a) => a.appointment_type === "maintenance").length,
    remocoes: concluidos.filter((a) => a.appointment_type === "removal").length,
    receitaAplicacoes: fromCents(aplicacoesRevenue),
    receitaManutencoes: fromCents(manutencoesRevenue),
    receitaRemocoes: fromCents(remocoesRevenue),
    receitaOutros: fromCents(faturamento - aplicacoesRevenue - manutencoesRevenue - remocoesRevenue),
  };
}

export interface DashboardData {
  summary: FinancialSummary;
  proximos: Appointment[];
  pendentes: Appointment[];
  retorno: ReturnClient[];
  totalClientes: number;
  clientesParaManutencao: number;
}

export interface ReturnClient {
  client: Client;
  ultimoProcedimento: Appointment;
  dias: number;
  situacao: "na-janela" | "atrasada" | "recente";
  precoManutencaoSugerido: string | null;
  whatsapp: string | null;
}

/** Último atendimento relevante para follow-up: aplicação, manutenção ou cortesia (não remoção). */
export function lastProcedure(s: Snapshot, clientId: string): Appointment | undefined {
  return s.appointments
    .filter((a) => a.client_id === clientId && a.status === "concluido" &&
      (a.appointment_type === "application" || a.appointment_type === "maintenance" || a.appointment_type === "complimentary"))
    .sort((a, b) => (a.date === b.date ? b.start_time.localeCompare(a.start_time) : b.date.localeCompare(a.date)))[0];
}

export function suggestedMaintenancePrice(s: Snapshot, apt: Appointment): string | null {
  const service = byId<Service>(s.services, apt.service_id) ??
    s.services.find((v) => v.name.toLowerCase() === apt.service_name.toLowerCase());
  return service?.maintenance_price ?? null;
}

export function returnClients(s: Snapshot): ReturnClient[] {
  const out: ReturnClient[] = [];
  for (const client of s.clients.filter((c) => c.status === "ativo")) {
    const ultimo = lastProcedure(s, client.id);
    if (!ultimo) continue;
    const dias = daysSince(ultimo.date);
    if (dias === null) continue;
    const { return_min_days: min, return_max_days: max } = s.settings;
    const situacao: ReturnClient["situacao"] = dias < min ? "recente" : dias <= max ? "na-janela" : "atrasada";
    out.push({
      client, ultimoProcedimento: ultimo, dias, situacao,
      precoManutencaoSugerido: suggestedMaintenancePrice(s, ultimo),
      whatsapp: client.phone,
    });
  }
  return out.sort((a, b) => b.dias - a.dias);
}

export function dashboardData(s: Snapshot, p: Period): DashboardData {
  const today = todayISO();
  const open = s.appointments.filter((a) => a.status === "agendado" || a.status === "confirmado");
  const retorno = returnClients(s).filter((r) => r.situacao !== "recente");
  return {
    summary: financialSummary(s, p),
    proximos: open.filter((a) => a.date >= today).sort((a, b) => `${a.date}${a.start_time}`.localeCompare(`${b.date}${b.start_time}`)).slice(0, 6),
    pendentes: open.filter((a) => a.date < today).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6),
    retorno,
    totalClientes: s.clients.filter((c) => c.status === "ativo").length,
    clientesParaManutencao: retorno.length,
  };
}

export interface LoyaltyProgress {
  client: Client;
  contagens: number;
  threshold: number;
  progresso: number;
  creditos: number;
  disponiveis: number;
  historico: { id: string; kind: string; description: string; created_at: string; used_at: string | null }[];
}

export function loyaltyProgress(s: Snapshot, clientId: string): LoyaltyProgress | null {
  const client = byId(s.clients, clientId);
  if (!client) return null;
  const records = s.loyalty_records.filter((r) => r.client_id === clientId);
  const contagens = records.filter((r) => r.kind === "contagem").length;
  const creditos = records.filter((r) => r.kind === "credito");
  const historico = records
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((r) => ({ id: r.id, kind: r.kind, description: r.description, created_at: r.created_at, used_at: r.used_at }));
  return {
    client, contagens, threshold: s.settings.loyalty_threshold,
    progresso: contagens % s.settings.loyalty_threshold,
    creditos: creditos.length,
    disponiveis: creditos.filter((c) => !c.used_at).length,
    historico,
  };
}

/** Evolução real de faturamento por mês (sem valores fictícios: meses sem lançamento = 0). */
export interface RevenuePoint { key: string; label: string; total: string }
export function revenueEvolution(s: Snapshot, months = 6): RevenuePoint[] {
  const base = parseDate(todayISO());
  const out: RevenuePoint[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(base.getFullYear(), base.getMonth() - i, 1);
    const [from, to] = monthRange(isoDate(d));
    const total = sum(s.transactions.filter((t) => revenue(t) && t.date >= from && t.date <= to).map((t) => t.amount));
    out.push({ key: isoDate(d).slice(0, 7), label: fmtDate(isoDate(d), "MMM/yy"), total: fromCents(total) });
  }
  return out;
}

/** Clientes cadastradas mais recentemente (ordem real de `joined_at`/`created_at`). */
export function recentClients(s: Snapshot, limit = 5): Client[] {
  return s.clients.slice().sort((a, b) =>
    `${b.joined_at}${b.created_at}`.localeCompare(`${a.joined_at}${a.created_at}`) || a.full_name.localeCompare(b.full_name, "pt-BR"),
  ).slice(0, limit);
}

/** Início da janela de manutenção prevista a partir do último procedimento relevante. */
export function nextMaintenanceForecast(s: Snapshot, clientId: string): string | null {
  const last = lastProcedure(s, clientId);
  if (!last) return null;
  return shiftDate(last.date, s.settings.return_min_days);
}

export interface ClientProfile {
  appointments: Appointment[];
  aplicacoes: Appointment[];
  manutencoes: Appointment[];
  remocoes: Appointment[];
  cortesias: Appointment[];
  transactions: Transaction[];
  totalPago: string;
  ultimaAplicacao: Appointment | undefined;
  ultimaManutencao: Appointment | undefined;
  loyalty: LoyaltyProgress | null;
  proximaManutencaoPrevista: string | null;
  referrals: { asReferrer: Referral[]; asReferred: Referral[] };
}

export function clientProfile(s: Snapshot, clientId: string): ClientProfile | null {
  if (!byId(s.clients, clientId)) return null;
  const appointments = s.appointments
    .filter((a) => a.client_id === clientId)
    .sort((a, b) => `${b.date}${b.start_time}`.localeCompare(`${a.date}${a.start_time}`));
  const done = appointments.filter((a) => a.status === "concluido");
  return {
    appointments,
    aplicacoes: appointments.filter((a) => a.appointment_type === "application"),
    manutencoes: appointments.filter((a) => a.appointment_type === "maintenance"),
    remocoes: appointments.filter((a) => a.appointment_type === "removal"),
    cortesias: appointments.filter((a) => a.appointment_type === "complimentary" || a.is_courtesy),
    // Histórico financeiro completo da cliente (não apenas o ano corrente).
    transactions: s.transactions.filter((t) => t.client_id === clientId && revenue(t))
      .sort((a, b) => `${b.date}${b.created_at}`.localeCompare(`${a.date}${a.created_at}`)),
    totalPago: fromCents(sum(s.transactions.filter((t) => t.client_id === clientId && revenue(t)).map((t) => t.amount))),
    ultimaAplicacao: done.find((a) => a.appointment_type === "application" || a.appointment_type === "complimentary"),
    ultimaManutencao: done.find((a) => a.appointment_type === "maintenance"),
    loyalty: loyaltyProgress(s, clientId),
    proximaManutencaoPrevista: nextMaintenanceForecast(s, clientId),
    referrals: {
      asReferrer: s.referrals.filter((r) => r.referrer_client_id === clientId),
      asReferred: s.referrals.filter((r) => r.referred_client_id === clientId),
    },
  };
}

export function appointmentConflicts(s: Snapshot, candidate: Pick<Appointment, "date" | "start_time" | "end_time" | "id">): Appointment[] {
  return s.appointments.filter((a) =>
    a.id !== candidate.id &&
    (a.status === "agendado" || a.status === "confirmado") &&
    a.date === candidate.date &&
    a.start_time < candidate.end_time && candidate.start_time < a.end_time,
  );
}

export function statusLabel(status: Appointment["status"]) { return STATUS_LABEL[status]; }

export function serviceLabel(s: Snapshot, apt: Appointment): string {
  return apt.service_name || byId<Service>(s.services, apt.service_id)?.name || "Serviço removido";
}

/** Linhas do histórico financeiro (receitas e despesas ordenadas). */
export function financialHistory(s: Snapshot, p: Period): Transaction[] {
  return s.transactions.filter((t) => inPeriod(t.date, p)).sort((a, b) => `${b.date}${b.created_at}`.localeCompare(`${a.date}${a.created_at}`));
}

export function sumCents(values: string[]) { return fromCents(sum(values)); }
export { add, appointmentResult, studioShareFor };
