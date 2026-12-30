import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import * as d from "@/lib/services/mutations";
import { getSnapshot } from "@/lib/services/snapshot";
import {
  clientProfile, financialSummary, lastProcedure, loyaltyProgress, recentClients, resolvePeriod,
  returnClients, revenueEvolution, transactionAppointmentType,
} from "@/lib/services/metrics";
import { appointmentResult } from "@/lib/finance";
import { formatBRL, toCents } from "@/lib/money";
import { shiftDate, todayISO } from "@/lib/dates";
import { DEFAULT_SERVICES, suggestedPrice, serviceKindForType, type AppointmentType } from "@/lib/types";

const DB = ".data/test-db.json";
const today = todayISO();

before(async () => { await fs.rm(DB, { force: true }); });
after(async () => { await fs.rm(DB, { force: true }); });

type AptInput = Parameters<typeof d.saveAppointment>[0];

function apt(overrides: Partial<AptInput> & { client_id: string; service_id: string }): AptInput {
  return {
    appointment_type: "application", date: today, start_time: "09:00",
    duration_minutes: 90, location: "casa", price: "100.00", notes: null, status: "confirmado",
    ...overrides,
  };
}

function complete(id: string, paid: string, extra: Partial<Parameters<typeof d.completeAppointment>[1]> = {}) {
  return d.completeAppointment(id, {
    paid_amount: paid, payment_method: "pix", is_courtesy: false,
    direct_cost: "0.00", direct_cost_category: "Cola", notes: null, ...extra,
  });
}

async function technique(name: string) {
  const s = await getSnapshot();
  const service = s.services.find((v) => v.name === name);
  assert.ok(service, `técnica ${name} deve existir`);
  return service;
}

test("1. Catálogo oficial: preços de aplicação e manutenção separados; Wet Look sem manutenção", async () => {
  const s = await getSnapshot();
  for (const official of DEFAULT_SERVICES) {
    const svc = s.services.find((v) => v.name === official.name);
    assert.ok(svc, `${official.name} presente`);
    assert.equal(svc.price, official.price, `aplicação de ${official.name}`);
    assert.equal(svc.maintenance_price, official.maintenance_price, `manutenção de ${official.name}`);
  }
  assert.equal(s.services.find((v) => v.name === "Wet Look")?.maintenance_price, null, "Wet Look não tem preço inventado");
  assert.equal(s.services.some((v) => v.name === "Manutenção" && v.kind === "manutencao" && v.active), false);
  const vb = await technique("Volume Brasileiro");
  assert.equal(suggestedPrice(vb, "application"), "100.00");
  assert.equal(suggestedPrice(vb, "maintenance"), "60.00");
  assert.equal(suggestedPrice(await technique("Wet Look"), "maintenance"), null);
  assert.equal(suggestedPrice(vb, "complimentary"), "0.00");
  assert.equal(serviceKindForType("maintenance"), "manutencao");
  assert.equal(serviceKindForType("application"), "aplicacao");
  assert.equal(formatBRL("60.00"), "R$\u00a060,00");
});

test("2. Manutenção sem preço configurado é recusada (nunca usa o preço de aplicação)", async () => {
  const c = await d.saveClient({ full_name: "Cliente Sem Preço", phone: null, birth_date: null, joined_at: today, preferred_effect: null, preferred_mapping: null, notes: null, status: "ativo" });
  const wet = await technique("Wet Look");
  await assert.rejects(
    d.saveAppointment(apt({ client_id: c.id, service_id: wet.id, appointment_type: "maintenance", price: "110.00", start_time: "10:00", date: shiftDate(today, -2) })),
    /Preço de manutenção não configurado/,
  );
  assert.equal((await getSnapshot()).appointments.filter((a) => a.client_id === c.id).length, 0);
  // Configuração do preço antes de salvar o agendamento.
  const configured = await d.setServiceMaintenancePrice(wet.id, "65.00");
  assert.equal(configured.maintenance_price, "65.00");
  const created = await d.saveAppointment(apt({ client_id: c.id, service_id: wet.id, appointment_type: "maintenance", price: "65.00", start_time: "10:00", date: shiftDate(today, -2) }));
  assert.equal(created.appointment_type, "maintenance");
  assert.equal(created.service_kind, "manutencao");
  assert.equal(created.price, "65.00");
  assert.equal(created.service_name, "Wet Look");
  assert.equal(created.is_courtesy, false);
  // Restaura o catálogo oficial (Wet Look sem manutenção) sem apagar o agendamento já criado.
  await d.saveService({ ...wet, maintenance_price: null }, wet.id);
  const after = await getSnapshot();
  assert.equal(after.services.find((v) => v.id === wet.id)?.maintenance_price, null);
  assert.equal(after.appointments.find((a) => a.id === created.id)?.price, "65.00", "snapshot preservado");
});

test("3. Aplicação e manutenção: receita, parte do estúdio e relatórios por tipo", async () => {
  const c = await d.saveClient({ full_name: "Cliente Financeiro", phone: "19999999999", birth_date: null, joined_at: today, preferred_effect: null, preferred_mapping: null, notes: null, status: "ativo" });
  const vb = await technique("Volume Brasileiro");
  const application = await d.saveAppointment(apt({ client_id: c.id, service_id: vb.id, price: "100.00", start_time: "08:00", location: "casa", date: shiftDate(today, -3) }));
  const maintenance = await d.saveAppointment(apt({ client_id: c.id, service_id: vb.id, appointment_type: "maintenance", price: "60.00", start_time: "11:00", location: "estudio", duration_minutes: 60, date: shiftDate(today, -3) }));
  await complete(application.id, "100.00");
  await complete(maintenance.id, "60.00", { direct_cost: "10.00" });
  const s = await getSnapshot();
  const app = s.appointments.find((a) => a.id === application.id)!;
  const man = s.appointments.find((a) => a.id === maintenance.id)!;
  assert.equal(app.studio_share, "0.00", "em casa não há parte do estúdio");
  assert.equal(man.studio_share, "30.00", "50% de R$ 60 = R$ 30");
  assert.equal(man.direct_cost, "10.00");
  assert.equal(appointmentResult(man), "20.00", "60 - 30 estúdio - 10 materiais");
  assert.equal(appointmentResult(app), "100.00");
  const revenues = s.transactions.filter((t) => t.type === "receita" && !t.voided);
  assert.equal(revenues.length, 2);
  assert.equal(revenues.find((t) => t.appointment_id === man.id)?.appointment_type, "maintenance");
  assert.equal(revenues.find((t) => t.appointment_id === app.id)?.appointment_type, "application");
  assert.equal(revenues.find((t) => t.appointment_id === man.id)?.category, "Manutenção");
  assert.equal(revenues.find((t) => t.appointment_id === app.id)?.category, "Aplicação");
  assert.equal(transactionAppointmentType(s, revenues.find((t) => t.appointment_id === man.id)!), "maintenance");
  const sum = financialSummary(s, resolvePeriod("mes"));
  assert.equal(sum.receitaAplicacoes, "100.00");
  assert.equal(sum.receitaManutencoes, "60.00");
  assert.equal(sum.parteEstudio, "30.00");
  assert.equal(sum.custosDiretos, "10.00");
  assert.equal(sum.faturamento, "160.00");
  assert.equal(sum.aplicacoes, 1);
  assert.equal(sum.manutencoes, 1);
});

test("4. Fidelidade: só aplicações pagas contam; manutenção e cortesia não contam; sem duplicidade", async () => {
  const c = await d.saveClient({ full_name: "Cliente Fidelidade", phone: null, birth_date: null, joined_at: today, preferred_effect: null, preferred_mapping: null, notes: null, status: "ativo" });
  const vb = await technique("Volume Brasileiro");
  let hour = 7;
  const newApt = (type: AppointmentType, price: string, location: "casa" | "estudio" = "casa") =>
    d.saveAppointment(apt({ client_id: c.id, service_id: vb.id, appointment_type: type, price, start_time: `${String(hour++).padStart(2, "0")}:00`, location, date: shiftDate(today, -4), force: true }));
  for (let i = 0; i < 8; i++) {
    const a = await newApt("application", "100.00");
    await complete(a.id, "100.00");
  }
  let loyalty = loyaltyProgress(await getSnapshot(), c.id)!;
  assert.equal(loyalty.contagens, 8);
  assert.equal(loyalty.progresso, 0);
  assert.equal(loyalty.creditos, 1, "crédito gerado após 8 aplicações");
  assert.equal(loyalty.disponiveis, 1);
  // 3 manutenções pagas não geram contagem nem crédito novo.
  for (let i = 0; i < 3; i++) {
    const a = await newApt("maintenance", "60.00", "estudio");
    await complete(a.id, "60.00");
  }
  loyalty = loyaltyProgress(await getSnapshot(), c.id)!;
  assert.equal(loyalty.contagens, 8, "manutenções não contam");
  assert.equal(loyalty.creditos, 1, "manutenções não desbloqueiam recompensa");
  // Cortesia: sem receita, sem contagem e com resgate do crédito.
  const courtesy = await newApt("complimentary", "0.00");
  await complete(courtesy.id, "0.00", { is_courtesy: true });
  const s = await getSnapshot();
  loyalty = loyaltyProgress(s, c.id)!;
  assert.equal(loyalty.contagens, 8);
  assert.equal(loyalty.creditos, 1);
  assert.equal(loyalty.disponiveis, 0, "crédito marcado como utilizado");
  assert.equal(s.transactions.filter((t) => t.appointment_id === courtesy.id && t.type === "receita").length, 0);
  assert.ok(s.loyalty_records.some((r) => r.kind === "credito" && r.used_appointment_id === courtesy.id));
  // Conclusão repetida não cria duplicidade.
  await assert.rejects(complete(courtesy.id, "0.00", { is_courtesy: true }), /já foi concluído/);
  assert.equal(loyaltyProgress(await getSnapshot(), c.id)!.contagens, 8);
  // Cortesia sem crédito disponível fica registrada como resgate (auditoria).
  const courtesy2 = await newApt("complimentary", "0.00");
  await complete(courtesy2.id, "0.00", { is_courtesy: true });
  assert.ok((await getSnapshot()).loyalty_records.some((r) => r.kind === "resgate" && r.used_appointment_id === courtesy2.id));
});

test("5. Preços históricos não mudam quando o catálogo é alterado", async () => {
  const vb = await technique("Volume Brasileiro");
  const s = await getSnapshot();
  const before = s.appointments.filter((a) => a.service_id === vb.id).map((a) => a.price);
  await d.saveService({ ...vb, price: "150.00", maintenance_price: "80.00" }, vb.id);
  const after = await getSnapshot();
  assert.equal(after.services.find((v) => v.id === vb.id)?.price, "150.00");
  assert.deepEqual(after.appointments.filter((a) => a.service_id === vb.id).map((a) => a.price), before);
  assert.equal(after.transactions.filter((t) => t.appointment_type === "maintenance").every((t) => t.amount !== "150.00"), true);
  await d.saveService({ ...vb, price: "100.00", maintenance_price: "60.00" }, vb.id);
});

test("6. Acompanhamento de manutenção: janela configurável, técnica, dias e preço sugerido", async () => {
  const c = await d.saveClient({ full_name: "Cliente Retorno", phone: "19988887777", birth_date: null, joined_at: today, preferred_effect: null, preferred_mapping: null, notes: null, status: "ativo" });
  const vb = await technique("Volume Brasileiro");
  const a = await d.saveAppointment(apt({ client_id: c.id, service_id: vb.id, price: "100.00", date: shiftDate(today, -17), start_time: "09:00" }));
  await complete(a.id, "100.00");
  let follow = returnClients(await getSnapshot()).find((r) => r.client.id === c.id)!;
  assert.equal(follow.dias, 17);
  assert.equal(follow.situacao, "na-janela");
  assert.equal(follow.precoManutencaoSugerido, "60.00");
  assert.equal(follow.whatsapp, "19988887777");
  assert.equal(follow.ultimoProcedimento.service_name, "Volume Brasileiro");
  await d.saveSettings({ return_min_days: 10, return_max_days: 12 });
  follow = returnClients(await getSnapshot()).find((r) => r.client.id === c.id)!;
  assert.equal(follow.situacao, "atrasada", "intervalo configurável aplicado");
  await d.saveSettings({ return_min_days: 15, return_max_days: 20 });
});

test("7. Funcionalidades preservadas: perfil, conflito de horário, estorno e indicação", async () => {
  const s0 = await getSnapshot();
  const c = s0.clients.find((v) => v.full_name === "Cliente Financeiro")!;
  const profile = clientProfile(s0, c.id)!;
  assert.equal(profile.aplicacoes.length, 1);
  assert.equal(profile.manutencoes.length, 1);
  assert.equal(profile.ultimaAplicacao?.appointment_type, "application");
  assert.equal(profile.ultimaManutencao?.appointment_type, "maintenance");
  assert.equal(profile.totalPago, "160.00");

  const c2 = await d.saveClient({ full_name: "Cliente Indicada", phone: null, birth_date: null, joined_at: today, preferred_effect: null, preferred_mapping: null, notes: null, status: "ativo" });
  await d.saveReferral({ referrer_client_id: c.id, referred_client_id: c2.id, date: today, notes: null });
  assert.equal((await getSnapshot()).referrals.find((r) => r.referred_client_id === c2.id)?.status, "pendente");
  // Manutenção paga NÃO valida indicação.
  const vb = await technique("Volume Brasileiro");
  const man = await d.saveAppointment(apt({ client_id: c2.id, service_id: vb.id, appointment_type: "maintenance", price: "60.00", start_time: "13:00" }));
  await complete(man.id, "60.00");
  assert.equal((await getSnapshot()).referrals.find((r) => r.referred_client_id === c2.id)?.status, "pendente");
  const app = await d.saveAppointment(apt({ client_id: c2.id, service_id: vb.id, price: "100.00", start_time: "14:00" }));
  await complete(app.id, "100.00");
  assert.equal((await getSnapshot()).referrals.find((r) => r.referred_client_id === c2.id)?.status, "valida");

  // Conflito de horário com confirmação explícita (somente agendamentos em aberto conflitam).
  await d.saveAppointment(apt({ client_id: c.id, service_id: vb.id, start_time: "14:00", price: "100.00" }));
  await assert.rejects(d.saveAppointment(apt({ client_id: c.id, service_id: vb.id, start_time: "14:30", price: "100.00" })), /Conflito de horário/);
  await d.saveAppointment(apt({ client_id: c.id, service_id: vb.id, start_time: "14:30", price: "100.00", force: true }));

  // Estorno sem exclusão definitiva.
  const tx = (await getSnapshot()).transactions.find((t) => t.type === "despesa" && t.cost_scope === "direto")!;
  await d.voidTransaction(tx.id);
  const s = await getSnapshot();
  assert.equal(s.transactions.filter((t) => t.id === tx.id).length, 1, "registro preservado");
  assert.equal(financialSummary(s, resolvePeriod("mes")).custosDiretos, "0.00", "estornado fora do cálculo");
});

const cadastro = (full_name: string) => d.saveClient({
  full_name, phone: null, birth_date: null, joined_at: today,
  preferred_effect: null, preferred_mapping: null, notes: null, status: "ativo",
});

test("8. Auditoria: conclusão só pelo fluxo financeiro; cortesia no estúdio sem parte do estúdio e estorno coerente", async () => {
  const c = await cadastro("Cliente Auditoria Cortesia");
  const vb = await technique("Volume Brasileiro");
  const cortesia = await d.saveAppointment(apt({ client_id: c.id, service_id: vb.id, appointment_type: "complimentary",
    price: "100.00", location: "estudio", start_time: "16:00" }));
  await assert.rejects(d.setAppointmentStatus(cortesia.id, "concluido"), /Use a opção Concluir/);
  await complete(cortesia.id, "0.00", { is_courtesy: true });
  let s = await getSnapshot();
  const done = s.appointments.find((a) => a.id === cortesia.id)!;
  assert.equal(done.paid_amount, "0.00");
  assert.equal(done.studio_share, "0.00", "cortesia não gera parte do estúdio");
  assert.equal(appointmentResult(done), "0.00");
  assert.equal(s.transactions.filter((t) => t.appointment_id === cortesia.id && t.type === "receita").length, 0);
  const mes = resolvePeriod("mes");
  const esperado = s.appointments
    .filter((a) => a.status === "concluido" && !a.is_courtesy && a.date >= mes.from && a.date <= mes.to &&
      s.transactions.some((t) => t.appointment_id === a.id && t.type === "receita" && !t.voided))
    .reduce((acc, a) => acc + toCents(a.studio_share ?? "0.00"), 0);
  assert.equal(toCents(financialSummary(s, mes).parteEstudio), esperado,
    "somente atendimentos com receita ativa entram na parte do estúdio");

  const pago = await d.saveAppointment(apt({ client_id: c.id, service_id: vb.id, location: "estudio",
    price: "100.00", start_time: "17:00" }));
  await complete(pago.id, "100.00");
  s = await getSnapshot();
  const antes = toCents(financialSummary(s, resolvePeriod("mes")).parteEstudio);
  assert.ok(antes >= 5000, "50% de R$ 100 entra no resumo");
  const receita = s.transactions.find((t) => t.appointment_id === pago.id && t.type === "receita")!;
  await d.voidTransaction(receita.id);
  s = await getSnapshot();
  assert.equal(toCents(financialSummary(s, resolvePeriod("mes")).parteEstudio), antes - 5000,
    "receita estornada retira a parte do estúdio correspondente");
  assert.equal(s.appointments.find((a) => a.id === pago.id)!.status, "concluido", "histórico preservado");
});

test("9. Auditoria: conclusão não duplica receita já vinculada ao atendimento", async () => {
  const c = await cadastro("Cliente Auditoria Receita");
  const vb = await technique("Volume Brasileiro");
  const a = await d.saveAppointment(apt({ client_id: c.id, service_id: vb.id, price: "100.00", start_time: "18:00" }));
  await d.saveTransaction({ type: "receita", category: "Aplicação", description: "Aplicação avulsa de auditoria",
    amount: "80.00", date: today, payment_method: "pix", location: null, cost_scope: null,
    appointment_id: a.id, notes: null });
  await complete(a.id, "100.00");
  const s = await getSnapshot();
  const receitas = s.transactions.filter((t) => t.appointment_id === a.id && t.type === "receita" && !t.voided);
  assert.equal(receitas.length, 1, "uma única receita ativa");
  assert.equal(s.appointments.find((x) => x.id === a.id)!.paid_amount, "80.00", "valor existente é a fonte da verdade");
});

test("10. Auditoria: forma de pagamento e validação de tipo × técnica no servidor", async () => {
  const c = await cadastro("Cliente Auditoria Validacao");
  const vb = await technique("Volume Brasileiro");
  const remocao = await technique("Remoção");
  await assert.rejects(d.saveAppointment(apt({ client_id: c.id, service_id: vb.id,
    appointment_type: "removal", start_time: "19:00" })), /não corresponde/);
  await assert.rejects(d.saveAppointment(apt({ client_id: c.id, service_id: remocao.id, start_time: "19:00" })), /não corresponde/);
  const a = await d.saveAppointment(apt({ client_id: c.id, service_id: vb.id, start_time: "19:00", payment_method: "cartao" }));
  assert.equal(a.payment_method, "cartao");
  const editado = await d.saveAppointment(apt({ client_id: c.id, service_id: vb.id,
    start_time: "19:00", payment_method: "pix" }), a.id);
  assert.equal(editado.payment_method, "pix");
  const cortesia = await d.saveAppointment(apt({ client_id: c.id, service_id: vb.id,
    appointment_type: "complimentary", price: "999.00", start_time: "21:00" }));
  assert.equal(cortesia.price, "0.00", "cortesia nunca recebe valor inventado");
});

test("11. Auditoria: evolução real, clientes recentes e histórico financeiro completo", async () => {
  let s = await getSnapshot();
  const ev = revenueEvolution(s, 6);
  assert.equal(ev.length, 6);
  assert.equal(ev[5].key, today.slice(0, 7));
  assert.ok(ev.every((p) => /^-?\d+\.\d{2}$/.test(p.total)));
  assert.equal(ev[5].total, financialSummary(s, resolvePeriod("mes")).faturamento,
    "último ponto é o faturamento real do mês");
  const recentes = recentClients(s, 5);
  assert.ok(recentes.length > 0 && recentes.length <= 5);

  const c = s.clients.find((v) => v.full_name === "Cliente Financeiro")!;
  const anterior = s.appointments.find((a) => a.client_id === c.id && a.status === "concluido")!;
  await d.saveTransaction({ type: "receita", category: "Aplicação", description: "Receita histórica de auditoria",
    amount: "55.00", date: "2025-06-10", payment_method: "dinheiro", location: null, cost_scope: null,
    appointment_id: anterior.id, notes: null });
  s = await getSnapshot();
  const profile = clientProfile(s, c.id)!;
  assert.ok(profile.transactions.some((t) => t.description === "Receita histórica de auditoria"),
    "histórico não é limitado ao ano corrente");
  assert.equal(profile.proximaManutencaoPrevista, shiftDate(lastProcedure(s, c.id)!.date, 15));
});
