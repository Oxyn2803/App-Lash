/** Domínio do DUDA LASH DESIGNER — GESTÃO.
 *  Valores monetários são strings decimais (NUMERIC no PostgreSQL); toda a aritmética
 *  é feita em centavos inteiros em lib/money.ts. Nunca usar ponto flutuante. */

export type ClientStatus = "ativo" | "inativo";
export type ServiceKind = "aplicacao" | "manutencao" | "remocao";
/** Tipo explícito do atendimento (autoridade para histórico, financeiro e fidelidade). */
export type AppointmentType = "application" | "maintenance" | "removal" | "complimentary";
export type AppointmentStatus =
  | "agendado"
  | "confirmado"
  | "concluido"
  | "cancelado"
  | "nao_compareceu";
export type AppointmentLocation = "casa" | "estudio";
export type TransactionType = "receita" | "despesa";
export type CostScope = "direto" | "geral";
export type PaymentMethod = "pix" | "dinheiro" | "cartao" | "transferencia" | "outro";
export type LoyaltyRecordKind = "contagem" | "credito" | "resgate";
export type ReferralStatus = "pendente" | "valida" | "cancelada";

export interface BaseRow {
  id: string;
  created_at: string;
  updated_at?: string;
}

export interface Profile extends BaseRow {
  email: string;
  full_name: string | null;
  is_admin: boolean;
}

export interface Client extends BaseRow {
  full_name: string;
  phone: string | null;
  birth_date: string | null;
  joined_at: string;
  preferred_effect: string | null;
  preferred_mapping: string | null;
  notes: string | null;
  status: ClientStatus;
}

export interface Service extends BaseRow {
  name: string;
  kind: ServiceKind;
  price: string;
  maintenance_price: string | null;
  duration_minutes: number;
  active: boolean;
  notes: string | null;
}

export interface Appointment extends BaseRow {
  client_id: string;
  service_id: string | null;
  service_name: string; // snapshot: preserva o nome mesmo se o catálogo mudar
  service_kind: ServiceKind; // snapshot legado (mantido sincronizado para compatibilidade)
  appointment_type: AppointmentType; // tipo explícito do atendimento
  price: string; // snapshot do preço combinado
  date: string; // yyyy-MM-dd
  start_time: string; // HH:mm
  end_time: string; // HH:mm
  location: AppointmentLocation;
  notes: string | null;
  status: AppointmentStatus;
  is_courtesy: boolean;
  payment_method: PaymentMethod | null;
  paid_amount: string | null;
  direct_cost: string | null;
  studio_share: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
}

export interface Transaction extends BaseRow {
  type: TransactionType;
  category: string;
  description: string;
  amount: string;
  date: string;
  payment_method: PaymentMethod | null;
  location: AppointmentLocation | null;
  cost_scope: CostScope | null;
  appointment_id: string | null;
  appointment_type: AppointmentType | null; // permite filtrar receitas por tipo de atendimento
  client_id: string | null;
  notes: string | null;
  voided: boolean;
}

export interface LoyaltyRecord extends BaseRow {
  client_id: string;
  appointment_id: string | null;
  kind: LoyaltyRecordKind;
  description: string;
  used_at: string | null;
  used_appointment_id: string | null;
}

export interface Referral extends BaseRow {
  referrer_client_id: string;
  referred_client_id: string;
  date: string;
  status: ReferralStatus;
  reward_description: string | null;
  reward_applied: boolean;
  validated_at: string | null;
  notes: string | null;
}

export interface BusinessSettings extends BaseRow {
  professional_name: string;
  business_name: string;
  whatsapp: string | null;
  admin_email: string;
  studio_percentage: string; // 0..100
  return_min_days: number;
  return_max_days: number;
  loyalty_enabled: boolean;
  loyalty_threshold: number;
  referral_reward_enabled: boolean;
  referral_reward_type: "nenhum" | "desconto" | "credito" | "outro";
  referral_reward_value: string;
  referral_reward_description: string | null;
  maintenance_message: string;
  theme_preference: "claro" | "escuro" | "sistema";
}

export const SETTINGS_ID = "00000000-0000-4000-a000-000000000001";

export const DEFAULT_SETTINGS: Omit<BusinessSettings, keyof BaseRow> = {
  professional_name: "Eduarda",
  business_name: "DUDA LASH DESIGNER",
  whatsapp: null,
  admin_email: "",
  studio_percentage: "50.00",
  return_min_days: 15,
  return_max_days: 20,
  loyalty_enabled: true,
  loyalty_threshold: 8,
  referral_reward_enabled: false,
  referral_reward_type: "nenhum",
  referral_reward_value: "0.00",
  referral_reward_description: null,
  maintenance_message:
    "Oi, {nome}! Tudo bem? Já está chegando o período ideal para sua manutenção de cílios. Se quiser, podemos encontrar um horário para você. 💙",
  theme_preference: "claro",
};

/** Preços oficiais iniciais. `maintenance_price: null` = não configurado (Wet Look). */
export const DEFAULT_SERVICES: {
  name: string; price: string; maintenance_price: string | null; kind: ServiceKind; duration_minutes: number;
}[] = [
  { name: "Fio a Fio", price: "80.00", maintenance_price: "40.00", kind: "aplicacao", duration_minutes: 90 },
  { name: "Híbrido", price: "90.00", maintenance_price: "50.00", kind: "aplicacao", duration_minutes: 90 },
  { name: "Volume Brasileiro", price: "100.00", maintenance_price: "60.00", kind: "aplicacao", duration_minutes: 90 },
  { name: "Volume Russo", price: "110.00", maintenance_price: "70.00", kind: "aplicacao", duration_minutes: 90 },
  { name: "Volume Egípcio", price: "120.00", maintenance_price: "80.00", kind: "aplicacao", duration_minutes: 90 },
  { name: "Mega Volume", price: "130.00", maintenance_price: "90.00", kind: "aplicacao", duration_minutes: 90 },
  { name: "Wet Look", price: "110.00", maintenance_price: null, kind: "aplicacao", duration_minutes: 90 },
  { name: "Remoção", price: "30.00", maintenance_price: null, kind: "remocao", duration_minutes: 45 },
];

/** Técnicas que possuem preço de manutenção configurável. */
export const TECHNIQUES = DEFAULT_SERVICES.filter((s) => s.kind === "aplicacao").map((s) => s.name);

export const MAPPING_OPTIONS = ["Boneca", "Gatinho", "Fox Eyes", "Natural", "Outro"];
export const EFFECT_OPTIONS = ["Fio a Fio", "Híbrido", "Volume Brasileiro", "Volume Egípcio", "Volume Russo", "Mega Volume", "Wet Look"];
export const EXPENSE_CATEGORIES = ["Cola", "Cílios", "Materiais descartáveis", "Pinças e ferramentas", "Higiene", "Transporte", "Outros", "Parte do estúdio"];

export const STATUS_LABEL: Record<AppointmentStatus, string> = {
  agendado: "Agendado",
  confirmado: "Confirmado",
  concluido: "Concluído",
  cancelado: "Cancelado",
  nao_compareceu: "Não compareceu",
};
export const LOCATION_LABEL: Record<AppointmentLocation, string> = { casa: "Em casa", estudio: "No estúdio" };
export const KIND_LABEL: Record<ServiceKind, string> = { aplicacao: "Aplicação", manutencao: "Manutenção", remocao: "Remoção" };
export const APPOINTMENT_TYPE_LABEL: Record<AppointmentType, string> = {
  application: "Aplicação", maintenance: "Manutenção", removal: "Remoção", complimentary: "Cortesia",
};
export const APPOINTMENT_TYPE_OPTIONS: { value: AppointmentType; label: string }[] = [
  { value: "application", label: "Aplicação" },
  { value: "maintenance", label: "Manutenção" },
  { value: "removal", label: "Remoção" },
  { value: "complimentary", label: "Cortesia" },
];
/** Converte o tipo explícito para o snapshot legado `service_kind` (compatibilidade com 0001_init). */
export function serviceKindForType(type: AppointmentType): ServiceKind {
  if (type === "maintenance") return "manutencao";
  if (type === "removal") return "remocao";
  return "aplicacao";
}
/** Preço sugerido do catálogo para um tipo e técnica. Nunca usa o preço de aplicação como manutenção. */
export function suggestedPrice(service: Pick<Service, "price" | "maintenance_price"> | undefined, type: AppointmentType): string | null {
  if (!service) return null;
  if (type === "complimentary") return "0.00";
  if (type === "maintenance") return service.maintenance_price;
  return service.price;
}
export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  pix: "Pix", dinheiro: "Dinheiro", cartao: "Cartão", transferencia: "Transferência", outro: "Outro",
};
