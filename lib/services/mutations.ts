import "server-only";
import { getRepo } from "@/lib/db";
import { DomainError } from "@/lib/db/types";
import { addMinutesToTime, nowISO, timeToMinutes, todayISO } from "@/lib/dates";
import { add, fromCents, percentage, sum, toCents } from "@/lib/money";
import {
  APPOINTMENT_TYPE_LABEL, DEFAULT_SETTINGS, SETTINGS_ID, type Appointment, type AppointmentLocation,
  type AppointmentStatus, type AppointmentType, type BusinessSettings, type Client, type CostScope,
  type PaymentMethod, type Referral, type Service, type ServiceKind, type Transaction,
  serviceKindForType,
} from "@/lib/types";
import { appointmentConflicts, studioShareFor } from "./metrics";
import { byId, getSnapshot } from "./snapshot";

const repo = () => getRepo();

/* ------------------------------- Clientes -------------------------------- */

export interface ClientInput {
  full_name: string;
  phone: string | null;
  birth_date: string | null;
  joined_at: string;
  preferred_effect: string | null;
  preferred_mapping: string | null;
  notes: string | null;
  status: "ativo" | "inativo";
}

export async function saveClient(input: ClientInput, id?: string): Promise<Client> {
  const s = await getSnapshot();
  const name = input.full_name.trim();
  if (name.length < 2) throw new DomainError("Informe o nome completo da cliente.");
  const duplicate = s.clients.find((c) => c.id !== id && c.full_name.trim().toLowerCase() === name.toLowerCase());
  if (duplicate) throw new DomainError("Já existe uma cliente com esse nome.");
  const data = { ...input, full_name: name };
  if (id) {
    if (!byId(s.clients, id)) throw new DomainError("Cliente não encontrada.");
    return repo().update("clients", id, data);
  }
  return repo().insert("clients", data);
}

export async function setClientStatus(id: string, status: "ativo" | "inativo") {
  const s = await getSnapshot();
  if (!byId(s.clients, id)) throw new DomainError("Cliente não encontrada.");
  await repo().update("clients", id, { status });
}

/* ------------------------------- Serviços -------------------------------- */

export interface ServiceInput {
  name: string;
  kind: ServiceKind;
  price: string;
  maintenance_price: string | null;
  duration_minutes: number;
  active: boolean;
  notes: string | null;
}

export async function saveService(input: ServiceInput, id?: string): Promise<Service> {
  const s = await getSnapshot();
  const name = input.name.trim();
  if (name.length < 2) throw new DomainError("Informe o nome do serviço.");
  if (s.services.some((v) => v.id !== id && v.name.toLowerCase() === name.toLowerCase()))
    throw new DomainError("Já existe um serviço com esse nome.");
  if (toCents(input.price) < 0) throw new DomainError("Preço inválido.");
  if (input.maintenance_price && toCents(input.maintenance_price) < 0) throw new DomainError("Preço de manutenção inválido.");
  const data = { ...input, name, duration_minutes: Math.max(15, Math.min(600, input.duration_minutes)) };
  if (id) {
    if (!byId(s.services, id)) throw new DomainError("Serviço não encontrado.");
    return repo().update("services", id, data);
  }
  return repo().insert("services", data);
}

export async function setServiceActive(id: string, active: boolean) {
  const s = await getSnapshot();
  if (!byId(s.services, id)) throw new DomainError("Serviço não encontrado.");
  await repo().update("services", id, { active });
}

/** Configura apenas o preço de manutenção de uma técnica (usado pelo formulário de agendamento). */
export async function setServiceMaintenancePrice(id: string, price: string) {
  const s = await getSnapshot();
  const service = byId(s.services, id);
  if (!service) throw new DomainError("Técnica não encontrada.");
  if (service.kind !== "aplicacao") throw new DomainError("Somente técnicas de aplicação possuem preço de manutenção.");
  if (toCents(price) <= 0) throw new DomainError("Informe um preço de manutenção maior que zero.");
  return repo().update("services", id, { maintenance_price: price });
}

/* ----------------------------- Agendamentos ------------------------------ */

export interface AppointmentInput {
  appointment_type: AppointmentType;
  client_id: string;
  service_id: string;
  date: string;
  start_time: string;
  duration_minutes: number;
  location: AppointmentLocation;
  price: string;
  payment_method?: PaymentMethod | null;
  notes: string | null;
  status: "agendado" | "confirmado";
  force?: boolean;
}

export async function saveAppointment(input: AppointmentInput, id?: string): Promise<Appointment> {
  const s = await getSnapshot();
  const client = byId(s.clients, input.client_id);
  if (!client) throw new DomainError("Selecione uma cliente válida.");
  const service = byId(s.services, input.service_id);
  if (!service) throw new DomainError("Selecione um serviço válido.");
  // Validação no servidor: o tipo do atendimento deve ser compatível com o serviço escolhido.
  if (input.appointment_type === "removal" ? service.kind !== "remocao" : service.kind !== "aplicacao")
    throw new DomainError("A técnica selecionada não corresponde ao tipo de atendimento.");
  const end_time = addMinutesToTime(input.start_time, input.duration_minutes);
  if (timeToMinutes(end_time) <= timeToMinutes(input.start_time)) throw new DomainError("Horário final inválido.");
  // Cortesias são aplicações gratuitas: nenhum valor combinado é presumido.
  const agreedPrice = input.appointment_type === "complimentary" ? "0.00" : input.price;
  if (toCents(agreedPrice) < 0) throw new DomainError("Preço combinado inválido.");
  // Manutenção nunca usa silenciosamente o preço de aplicação: exige preço configurado na técnica.
  if (input.appointment_type === "maintenance" && !service.maintenance_price)
    throw new DomainError(`Preço de manutenção não configurado para ${service.name}. Configure o valor em Serviços antes de agendar.`);

  if (id) {
    const current = byId(s.appointments, id);
    if (!current) throw new DomainError("Agendamento não encontrado.");
    if (current.status === "concluido" || current.status === "cancelado" || current.status === "nao_compareceu")
      throw new DomainError("Não é possível editar um atendimento finalizado.");
  }

  const candidate = { id: id ?? "", date: input.date, start_time: input.start_time, end_time };
  const conflicts = appointmentConflicts(s, candidate);
  if (conflicts.length && !input.force) {
    const nomes = conflicts.map((c) => `${c.start_time}–${c.end_time} ${byId(s.clients, c.client_id)?.full_name ?? ""}`).join(", ");
    throw new DomainError(`Conflito de horário com: ${nomes}. Confirme para agendar mesmo assim.`);
  }

  // Snapshot: o histórico preserva nome, tipo e preço combinado mesmo se o catálogo mudar.
  const data = {
    appointment_type: input.appointment_type,
    client_id: input.client_id,
    service_id: service.id,
    service_name: service.name,
    service_kind: serviceKindForType(input.appointment_type),
    price: agreedPrice,
    payment_method: input.payment_method ?? null,
    is_courtesy: input.appointment_type === "complimentary",
    date: input.date,
    start_time: input.start_time,
    end_time,
    location: input.location,
    notes: input.notes,
    status: input.status,
  };
  if (id) return repo().update("appointments", id, data);
  return repo().insert("appointments", {
    ...data, paid_amount: null,
    direct_cost: "0.00", studio_share: "0.00", completed_at: null, cancelled_at: null,
  });
}

export async function setAppointmentStatus(id: string, status: AppointmentStatus) {
  const s = await getSnapshot();
  const apt = byId(s.appointments, id);
  if (!apt) throw new DomainError("Agendamento não encontrado.");
  if (apt.status === "concluido" && status !== "concluido") throw new DomainError("Atendimento já concluído.");
  // Conclusão somente pelo fluxo financeiro (completeAppointment): evita atendimento
  // "concluído" sem receita, parte do estúdio, fidelidade e indicação registrados.
  if (status === "concluido") throw new DomainError("Use a opção Concluir para registrar o pagamento deste atendimento.");
  const patch: Partial<Appointment> = { status };
  if (status === "cancelado" || status === "nao_compareceu") patch.cancelled_at = nowISO();
  else patch.cancelled_at = null;
  await repo().update("appointments", id, patch);
  // Cancelamento/ausência nunca gera receita: estorna eventuais receitas ligadas.
  if (status === "cancelado" || status === "nao_compareceu") {
    for (const t of s.transactions.filter((t) => t.appointment_id === id && t.type === "receita" && !t.voided))
      await repo().update("transactions", t.id, { voided: true });
  }
}

/* --------------------------- Conclusão / caixa --------------------------- */

export interface CompletionInput {
  paid_amount: string;
  payment_method: PaymentMethod;
  is_courtesy: boolean;
  direct_cost: string;
  direct_cost_category: string;
  notes: string | null;
}

export async function completeAppointment(id: string, input: CompletionInput) {
  const s = await getSnapshot();
  const apt = byId(s.appointments, id);
  if (!apt) throw new DomainError("Agendamento não encontrado.");
  if (apt.status === "concluido") throw new DomainError("Atendimento já foi concluído.");
  if (apt.status === "cancelado" || apt.status === "nao_compareceu") throw new DomainError("Reative o agendamento antes de concluí-lo.");
  const client = byId(s.clients, apt.client_id);
  if (!client) throw new DomainError("Cliente do agendamento não encontrada.");
  // Cortesias são definidas pelo tipo do atendimento ou pela opção de resgate na conclusão.
  const courtesy = input.is_courtesy || apt.appointment_type === "complimentary";
  const existingRevenue = s.transactions.find((t) => t.appointment_id === apt.id && t.type === "receita" && !t.voided);
  // Se já havia receita ativa vinculada, ela é a fonte da verdade (sem duplicar lançamentos).
  const paid = courtesy ? "0.00" : existingRevenue?.amount ?? input.paid_amount;
  if (toCents(paid) < 0) throw new DomainError("Valor recebido inválido.");
  // Cortesia nunca gera participação do estúdio (não há receita a dividir).
  const share = courtesy ? "0.00" : studioShareFor(apt, s.settings.studio_percentage);
  const stamp = nowISO();

  // 1) Receita: cortesias NÃO geram receita recebida; evita lançamento duplicado.
  if (courtesy && existingRevenue) await repo().update("transactions", existingRevenue.id, { voided: true });
  if (!courtesy && toCents(paid) > 0 && !existingRevenue) {
    const label = APPOINTMENT_TYPE_LABEL[apt.appointment_type];
    await repo().insert("transactions", {
      type: "receita", category: label,
      description: `${label} · ${apt.service_name} · ${client.full_name}`,
      amount: paid, date: apt.date, payment_method: input.payment_method,
      location: apt.location, cost_scope: null, appointment_id: apt.id,
      appointment_type: apt.appointment_type,
      client_id: apt.client_id, notes: input.notes, voided: false,
    });
  }

  // 2) Custo direto (material do procedimento), nunca misturado com despesas gerais.
  let directCents = sum(s.transactions.filter((t) => t.appointment_id === apt.id && t.type === "despesa" && t.cost_scope === "direto" && !t.voided).map((t) => t.amount));
  if (toCents(input.direct_cost) > 0) {
    const cost = await repo().insert("transactions", {
      type: "despesa", category: input.direct_cost_category,
      description: `Materiais · ${apt.service_name} · ${client.full_name}`,
      amount: input.direct_cost, date: apt.date, payment_method: input.payment_method,
      location: apt.location, cost_scope: "direto", appointment_id: apt.id,
      appointment_type: apt.appointment_type,
      client_id: apt.client_id, notes: null, voided: false,
    });
    directCents += toCents(cost.amount);
  }

  // 3) Atualiza o atendimento (histórico da cliente).
  await repo().update("appointments", id, {
    status: "concluido", paid_amount: paid, payment_method: input.payment_method,
    is_courtesy: courtesy, direct_cost: fromCents(directCents),
    studio_share: share, completed_at: stamp, notes: input.notes ?? apt.notes,
  });

  // Fidelidade: somente APLICAÇÕES completas pagas contam. Manutenções e cortesias não contam.
  const aplicacaoPaga = apt.appointment_type === "application" && !courtesy && toCents(paid) > 0;

  // 4) Fidelidade: somente aplicações pagas contam; unicidade pelo appointment_id.
  if (s.settings.loyalty_enabled && aplicacaoPaga) {
    const already = s.loyalty_records.some((r) => r.appointment_id === apt.id && r.kind === "contagem");
    if (!already) {
      await repo().insert("loyalty_records", {
        client_id: apt.client_id, appointment_id: apt.id, kind: "contagem",
        description: `Aplicação paga: ${apt.service_name}`, used_at: null, used_appointment_id: null,
      });
      const contagens = s.loyalty_records.filter((r) => r.client_id === apt.client_id && r.kind === "contagem").length + 1;
      const creditos = s.loyalty_records.filter((r) => r.client_id === apt.client_id && r.kind === "credito").length;
      const threshold = Math.max(1, s.settings.loyalty_threshold);
      const creditosDevidos = Math.floor(contagens / threshold);
      for (let i = creditos; i < creditosDevidos; i++) {
        await repo().insert("loyalty_records", {
          client_id: apt.client_id, appointment_id: null, kind: "credito",
          description: `Aplicação gratuita conquistada (${threshold} aplicações pagas)`,
          used_at: null, used_appointment_id: null,
        });
      }
    }
  }

  // 5) Resgate de cortesia: marca crédito como utilizado; sem crédito, registra o resgate no histórico.
  if (courtesy) {
    const credito = s.loyalty_records
      .filter((r) => r.client_id === apt.client_id && r.kind === "credito" && !r.used_at)
      .sort((a, b) => a.created_at.localeCompare(b.created_at))[0];
    if (credito) {
      await repo().update("loyalty_records", credito.id, { used_at: stamp, used_appointment_id: apt.id });
    } else if (!s.loyalty_records.some((r) => r.used_appointment_id === apt.id && r.kind === "resgate")) {
      await repo().insert("loyalty_records", {
        client_id: apt.client_id, appointment_id: apt.id, kind: "resgate",
        description: `Cortesia registrada como recompensa resgatada · ${apt.service_name}`,
        used_at: stamp, used_appointment_id: apt.id,
      });
    }
  }

  // 6) Indicação só é válida após aplicação paga da nova cliente.
  if (aplicacaoPaga) {
    for (const r of s.referrals.filter((r) => r.referred_client_id === apt.client_id && r.status === "pendente")) {
      const reward = s.settings.referral_reward_enabled && s.settings.referral_reward_type !== "nenhum";
      await repo().update("referrals", r.id, {
        status: "valida", validated_at: stamp,
        reward_description: reward ? (s.settings.referral_reward_description || r.reward_description) : r.reward_description,
        reward_applied: reward,
      });
    }
  }
}

/* ----------------------------- Transações -------------------------------- */

export interface TransactionInput {
  type: "receita" | "despesa";
  category: string;
  description: string;
  amount: string;
  date: string;
  payment_method: PaymentMethod | null;
  location: AppointmentLocation | null;
  cost_scope: CostScope | null;
  appointment_id: string | null;
  notes: string | null;
}

export async function saveTransaction(input: TransactionInput, id?: string): Promise<Transaction> {
  const s = await getSnapshot();
  if (!input.description.trim()) throw new DomainError("Informe uma descrição.");
  if (toCents(input.amount) <= 0) throw new DomainError("Informe um valor maior que zero.");
  if (input.type === "despesa" && input.cost_scope === "direto" && !input.appointment_id)
    throw new DomainError("Selecione o atendimento vinculado ao custo direto.");
  if (input.appointment_id && !byId(s.appointments, input.appointment_id)) throw new DomainError("Atendimento inválido.");
  const linked = input.appointment_id ? byId(s.appointments, input.appointment_id) : undefined;
  const data = {
    ...input, description: input.description.trim(),
    cost_scope: input.type === "despesa" ? (input.cost_scope ?? "geral") : null,
    appointment_type: linked?.appointment_type ?? null,
  };
  if (id) {
    const existing = byId(s.transactions, id);
    if (!existing) throw new DomainError("Lançamento não encontrado.");
    if (existing.appointment_id && existing.type === "receita")
      throw new DomainError("Receitas de atendimento são alteradas pela Agenda.");
    return repo().update("transactions", id, data);
  }
  const created = await repo().insert("transactions", { ...data, client_id: input.appointment_id ? byId(s.appointments, input.appointment_id)?.client_id ?? null : null, voided: false });
  await syncDirectCosts(input.appointment_id);
  return created;
}

/** Evita exclusões definitivas: estorna (soft delete) o lançamento financeiro. */
export async function voidTransaction(id: string, voided = true) {
  const s = await getSnapshot();
  const t = byId(s.transactions, id);
  if (!t) throw new DomainError("Lançamento não encontrado.");
  await repo().update("transactions", id, { voided });
  await syncDirectCosts(t.appointment_id);
}

async function syncDirectCosts(appointmentId: string | null) {
  if (!appointmentId) return;
  const s = await getSnapshot();
  const apt = byId(s.appointments, appointmentId);
  if (!apt || apt.status !== "concluido") return;
  const total = sum(s.transactions.filter((t) => t.appointment_id === appointmentId && t.type === "despesa" && t.cost_scope === "direto" && !t.voided).map((t) => t.amount));
  await repo().update("appointments", appointmentId, { direct_cost: fromCents(total) });
}

/* ------------------------------ Fidelidade ------------------------------- */

export async function redeemLoyaltyCredit(clientId: string, recordId: string, appointmentId?: string) {
  const s = await getSnapshot();
  const record = byId(s.loyalty_records, recordId);
  if (!record || record.client_id !== clientId || record.kind !== "credito") throw new DomainError("Crédito inválido.");
  if (record.used_at) throw new DomainError("Este crédito já foi utilizado.");
  if (appointmentId && !byId(s.appointments, appointmentId)) throw new DomainError("Atendimento inválido.");
  await repo().update("loyalty_records", recordId, { used_at: nowISO(), used_appointment_id: appointmentId ?? null });
}

/* ------------------------------ Indicações ------------------------------- */

export interface ReferralInput {
  referrer_client_id: string;
  referred_client_id: string;
  date: string;
  notes: string | null;
}

export async function saveReferral(input: ReferralInput): Promise<Referral> {
  const s = await getSnapshot();
  if (input.referrer_client_id === input.referred_client_id) throw new DomainError("A cliente indicada deve ser diferente de quem indicou.");
  if (!byId(s.clients, input.referrer_client_id) || !byId(s.clients, input.referred_client_id)) throw new DomainError("Cliente inválida.");
  if (s.referrals.some((r) => r.referred_client_id === input.referred_client_id && r.status !== "cancelada"))
    throw new DomainError("Essa cliente já possui uma indicação registrada.");
  const jaPaga = s.appointments.some((a) => a.client_id === input.referred_client_id && a.status === "concluido" && a.appointment_type === "application" && !a.is_courtesy && toCents(a.paid_amount) > 0);
  return repo().insert("referrals", {
    ...input,
    status: jaPaga ? "valida" : "pendente",
    validated_at: jaPaga ? nowISO() : null,
    reward_description: s.settings.referral_reward_enabled ? s.settings.referral_reward_description : null,
    reward_applied: false,
  });
}

export async function setReferralStatus(id: string, status: "pendente" | "valida" | "cancelada") {
  const s = await getSnapshot();
  const r = byId(s.referrals, id);
  if (!r) throw new DomainError("Indicação não encontrada.");
  if (status === "valida" && r.status !== "valida") {
    const jaPaga = s.appointments.some((a) => a.client_id === r.referred_client_id && a.status === "concluido" && a.appointment_type === "application" && !a.is_courtesy && toCents(a.paid_amount) > 0);
    if (!jaPaga) throw new DomainError("A indicação só é válida após a nova cliente concluir e pagar uma aplicação.");
  }
  await repo().update("referrals", id, { status, validated_at: status === "valida" ? nowISO() : null });
}

/* ---------------------------- Configurações ------------------------------ */

export async function saveSettings(input: Partial<Omit<BusinessSettings, "id" | "created_at" | "updated_at">>) {
  const pct = Number(input.studio_percentage ?? 50);
  if (!Number.isFinite(pct) || pct < 0 || pct > 100) throw new DomainError("O percentual do estúdio deve estar entre 0 e 100.");
  if ((input.return_min_days ?? 0) < 1 || (input.return_max_days ?? 99) < (input.return_min_days ?? 1))
    throw new DomainError("A janela de retorno é inválida.");
  if ((input.loyalty_threshold ?? 8) < 1) throw new DomainError("A meta de fidelidade deve ser ao menos 1.");
  const s = await getSnapshot();
  const current = s.settingsExists ? s.settings : undefined;
  const data = { ...DEFAULT_SETTINGS, ...current, ...input, id: SETTINGS_ID };
  if (current) return repo().update("business_settings", SETTINGS_ID, data);
  return repo().insert("business_settings", data);
}

/** Recalcula a parte do estúdio dos atendimentos concluídos após alterar o percentual. */
export async function recomputeStudioShares() {
  const s = await getSnapshot();
  for (const apt of s.appointments.filter((a) => a.status === "concluido")) {
    const share = studioShareFor(apt, s.settings.studio_percentage);
    if (share !== apt.studio_share) await repo().update("appointments", apt.id, { studio_share: share });
  }
}

export async function exportBackup(): Promise<Record<string, unknown>> {
  const s = await getSnapshot();
  return {
    generated_at: nowISO(),
    business: s.settings.business_name,
    tables: {
      clients: s.clients, services: s.services, appointments: s.appointments,
      transactions: s.transactions, loyalty_records: s.loyalty_records, referrals: s.referrals,
      business_settings: s.settings ? [s.settings] : [],
    },
  };
}

export { todayISO, add, percentage };
