"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireSession, signIn as authSignIn, signOut as authSignOut } from "@/lib/auth";
import { dataMode } from "@/lib/db";
import { createClient } from "@/lib/supabase/server";
import * as domain from "@/lib/services/mutations";
import { getSnapshot } from "@/lib/services/snapshot";
import { DomainError } from "@/lib/db/types";
import { parseMoneyInput } from "@/lib/money";

export type ActionResult<T = unknown> = { ok: true; data?: T } | { ok: false; error: string; conflict?: boolean };

const str = z.string().trim();
const optionalStr = z.string().trim().optional().nullable().transform((v) => (v && v !== "" ? v : null));
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.");
const timeStr = z.string().regex(/^\d{2}:\d{2}$/, "Horário inválido.");
const locationEnum = z.enum(["casa", "estudio"]);
const appointmentTypeEnum = z.enum(["application", "maintenance", "removal", "complimentary"]);

export async function setMaintenancePriceAction(serviceId: string, raw: unknown): Promise<ActionResult> {
  const price = money(raw);
  if (price === null) return { ok: false, error: "Preço de manutenção inválido." };
  return run(() => domain.setServiceMaintenancePrice(serviceId, price));
}
const paymentEnum = z.enum(["pix", "dinheiro", "cartao", "transferencia", "outro"]);

function fail(error: z.ZodError): ActionResult {
  return { ok: false, error: error.issues[0]?.message || "Dados inválidos." };
}
function money(v: unknown): string | null { return parseMoneyInput(v); }

async function run<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  await requireSession();
  try {
    const data = await fn();
    revalidatePath("/", "layout");
    return { ok: true, data };
  } catch (e) {
    if (e instanceof DomainError) return { ok: false, error: e.message, conflict: e.message.startsWith("Conflito de horário") };
    if (e instanceof z.ZodError) return fail(e) as ActionResult<T>;
    console.error("[action]", e);
    return { ok: false, error: "Não foi possível concluir a operação. Tente novamente." } as ActionResult<T>;
  }
}

/* --------------------------------- Auth ---------------------------------- */

export async function loginAction(email: string, password: string): Promise<ActionResult> {
  const parsed = z.object({ email: z.email("E-mail inválido."), password: str.min(1, "Informe a senha.") }).safeParse({ email, password });
  if (!parsed.success) return fail(parsed.error);
  const result = await authSignIn(parsed.data.email, parsed.data.password);
  return result.ok ? { ok: true } : { ok: false, error: result.error ?? "Falha ao entrar." };
}

export async function logoutAction() {
  await authSignOut();
  redirect("/login");
}

/** Endereço de retorno do e-mail de recuperação, restrito a hosts conhecidos. */
async function recoveryRedirect(): Promise<string | null> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  if (!/^(app-lash-lovat\.vercel\.app|localhost:3000|[\w-]+\.e2b\.app)(:\d+)?$/.test(host)) return null;
  return `${proto}://${host}/auth/callback?proximo=/redefinir-senha`;
}

/** Recuperação de senha do Supabase Auth (somente para o e-mail administrativo autorizado). */
export async function requestPasswordResetAction(email: string): Promise<ActionResult> {
  const parsed = z.object({ email: z.email("E-mail inválido.") }).safeParse({ email });
  if (!parsed.success) return fail(parsed.error);
  // Resposta genérica: não revela se o e-mail existe ou é o autorizado.
  const generic = { ok: true } as ActionResult;
  const admin = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  if (dataMode() !== "supabase" || !admin || parsed.data.email.trim().toLowerCase() !== admin) return generic;
  const redirectTo = await recoveryRedirect();
  if (!redirectTo) return { ok: false, error: "Não foi possível iniciar a recuperação neste endereço." };
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(admin, { redirectTo });
  if (error) console.error("[action] resetPasswordForEmail", error.message);
  return generic;
}

/** Troca de senha somente com sessão válida (link de recuperação ou conta autenticada). */
export async function updatePasswordAction(password: string): Promise<ActionResult> {
  const parsed = z.string().min(8, "A nova senha deve ter pelo menos 8 caracteres.").safeParse(password);
  if (!parsed.success) return fail(parsed.error);
  await requireSession();
  if (dataMode() !== "supabase") return { ok: false, error: "Disponível apenas com Supabase Auth." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data });
  if (error) return { ok: false, error: "Não foi possível atualizar a senha. Solicite um novo link." };
  return { ok: true };
}

/* -------------------------------- Clients -------------------------------- */

const clientSchema = z.object({
  full_name: str.min(2, "Informe o nome completo."),
  phone: optionalStr,
  birth_date: optionalStr,
  joined_at: dateStr,
  preferred_effect: optionalStr,
  preferred_mapping: optionalStr,
  notes: optionalStr,
  status: z.enum(["ativo", "inativo"]),
});

export async function saveClientAction(raw: unknown, id?: string): Promise<ActionResult> {
  const parsed = clientSchema.safeParse(raw);
  if (!parsed.success) return fail(parsed.error);
  return run(() => domain.saveClient(parsed.data, id));
}

export async function setClientStatusAction(id: string, status: "ativo" | "inativo") {
  return run(() => domain.setClientStatus(id, status));
}

/* -------------------------------- Services -------------------------------- */

const serviceSchema = z.object({
  name: str.min(2, "Informe o nome do serviço."),
  kind: z.enum(["aplicacao", "manutencao", "remocao"]),
  price: z.string().min(1),
  maintenance_price: optionalStr,
  duration_minutes: z.coerce.number().int().min(15).max(600),
  active: z.boolean(),
  notes: optionalStr,
});

export async function saveServiceAction(raw: unknown, id?: string): Promise<ActionResult> {
  const parsed = serviceSchema.safeParse(raw);
  if (!parsed.success) return fail(parsed.error);
  const price = money(parsed.data.price);
  const maintenance = parsed.data.maintenance_price ? money(parsed.data.maintenance_price) : null;
  if (price === null || (parsed.data.maintenance_price && maintenance === null)) return { ok: false, error: "Preço inválido." };
  return run(() => domain.saveService({ ...parsed.data, price, maintenance_price: maintenance }, id));
}

export async function setServiceActiveAction(id: string, active: boolean) {
  return run(() => domain.setServiceActive(id, active));
}

/* ------------------------------ Appointments ------------------------------ */

const appointmentSchema = z.object({
  appointment_type: appointmentTypeEnum,
  client_id: str.min(1, "Selecione uma cliente."),
  service_id: str.min(1, "Selecione um serviço."),
  date: dateStr,
  start_time: timeStr,
  duration_minutes: z.coerce.number().int().min(15).max(600),
  location: locationEnum,
  price: z.string().min(1),
  payment_method: paymentEnum.nullable().optional(),
  notes: optionalStr,
  status: z.enum(["agendado", "confirmado"]),
  force: z.boolean().optional(),
});

export async function saveAppointmentAction(raw: unknown, id?: string): Promise<ActionResult> {
  const parsed = appointmentSchema.safeParse(raw);
  if (!parsed.success) return fail(parsed.error);
  const price = money(parsed.data.price);
  if (price === null) return { ok: false, error: "Preço combinado inválido." };
  return run(() => domain.saveAppointment({ ...parsed.data, price, payment_method: parsed.data.payment_method ?? null }, id));
}

export async function setAppointmentStatusAction(id: string, status: "agendado" | "confirmado" | "concluido" | "cancelado" | "nao_compareceu") {
  return run(() => domain.setAppointmentStatus(id, status));
}

const completionSchema = z.object({
  paid_amount: z.string().optional(),
  payment_method: paymentEnum,
  is_courtesy: z.boolean(),
  direct_cost: z.string().optional(),
  direct_cost_category: str.min(1),
  notes: optionalStr,
});

export async function completeAppointmentAction(id: string, raw: unknown): Promise<ActionResult> {
  const parsed = completionSchema.safeParse(raw);
  if (!parsed.success) return fail(parsed.error);
  const paid = money(parsed.data.paid_amount ?? "0");
  const cost = money(parsed.data.direct_cost ?? "0");
  if (paid === null || cost === null) return { ok: false, error: "Valor inválido." };
  if (!parsed.data.is_courtesy && paid === "0.00") return { ok: false, error: "Informe o valor recebido ou marque como cortesia." };
  return run(() => domain.completeAppointment(id, {
    ...parsed.data, paid_amount: paid, direct_cost: cost,
  }));
}

/* ------------------------------ Transactions ------------------------------ */

const transactionSchema = z.object({
  type: z.enum(["receita", "despesa"]),
  category: str.min(1, "Selecione uma categoria."),
  description: str.min(1, "Informe uma descrição."),
  amount: z.string().min(1),
  date: dateStr,
  payment_method: paymentEnum.nullable().optional(),
  location: locationEnum.nullable().optional(),
  cost_scope: z.enum(["direto", "geral"]).nullable().optional(),
  appointment_id: optionalStr,
  notes: optionalStr,
});

export async function saveTransactionAction(raw: unknown, id?: string): Promise<ActionResult> {
  const parsed = transactionSchema.safeParse(raw);
  if (!parsed.success) return fail(parsed.error);
  const amount = money(parsed.data.amount);
  if (amount === null) return { ok: false, error: "Valor inválido." };
  return run(() => domain.saveTransaction({
    ...parsed.data, amount,
    payment_method: parsed.data.payment_method ?? null,
    location: parsed.data.location ?? null,
    cost_scope: parsed.data.cost_scope ?? null,
    appointment_id: parsed.data.appointment_id ?? null,
  }, id));
}

export async function voidTransactionAction(id: string, voided = true) {
  return run(() => domain.voidTransaction(id, voided));
}

/* ------------------------------- Loyalty ---------------------------------- */

export async function redeemCreditAction(clientId: string, recordId: string, appointmentId?: string) {
  return run(() => domain.redeemLoyaltyCredit(clientId, recordId, appointmentId));
}

/* ------------------------------ Referrals --------------------------------- */

const referralSchema = z.object({
  referrer_client_id: str.min(1, "Selecione quem indicou."),
  referred_client_id: str.min(1, "Selecione a cliente indicada."),
  date: dateStr,
  notes: optionalStr,
});

export async function saveReferralAction(raw: unknown): Promise<ActionResult> {
  const parsed = referralSchema.safeParse(raw);
  if (!parsed.success) return fail(parsed.error);
  return run(() => domain.saveReferral(parsed.data));
}

export async function setReferralStatusAction(id: string, status: "pendente" | "valida" | "cancelada") {
  return run(() => domain.setReferralStatus(id, status));
}

/* ------------------------------- Settings --------------------------------- */

const settingsSchema = z.object({
  professional_name: str.min(1, "Informe o nome da profissional."),
  business_name: str.min(1, "Informe o nome do negócio."),
  whatsapp: optionalStr,
  studio_percentage: z.string().min(1),
  return_min_days: z.coerce.number().int().min(1).max(365),
  return_max_days: z.coerce.number().int().min(1).max(365),
  loyalty_enabled: z.boolean(),
  loyalty_threshold: z.coerce.number().int().min(1).max(100),
  referral_reward_enabled: z.boolean(),
  referral_reward_type: z.enum(["nenhum", "desconto", "credito", "outro"]),
  referral_reward_value: z.string().min(1),
  referral_reward_description: optionalStr,
  maintenance_message: str.min(1, "Informe a mensagem pronta."),
  theme_preference: z.enum(["claro", "escuro", "sistema"]),
});

export async function saveSettingsAction(raw: unknown): Promise<ActionResult> {
  const parsed = settingsSchema.safeParse(raw);
  if (!parsed.success) return fail(parsed.error);
  const pct = Number(parsed.data.studio_percentage.replace(",", "."));
  const rewardValue = money(parsed.data.referral_reward_value);
  if (!Number.isFinite(pct) || pct < 0 || pct > 100) return { ok: false, error: "Percentual do estúdio inválido (0 a 100)." };
  if (rewardValue === null) return { ok: false, error: "Valor do benefício inválido." };
  return run(async () => {
    await domain.saveSettings({ ...parsed.data, studio_percentage: pct.toFixed(2), referral_reward_value: rewardValue });
    await domain.recomputeStudioShares();
  });
}

export async function exportBackupAction(): Promise<ActionResult<Record<string, unknown>>> {
  return run(() => domain.exportBackup());
}

export async function getSnapshotForExport() {
  await requireSession();
  return getSnapshot();
}
