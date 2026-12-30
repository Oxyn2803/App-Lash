import "server-only";
import { getRepo } from "@/lib/db";
import { DEFAULT_SETTINGS, SETTINGS_ID, type Appointment, type AppointmentType, type BusinessSettings, type Client, type LoyaltyRecord, type Referral, type Service, type Transaction } from "@/lib/types";
import { nowISO } from "@/lib/dates";

export interface Snapshot {
  clients: Client[];
  services: Service[];
  appointments: Appointment[];
  transactions: Transaction[];
  loyalty_records: LoyaltyRecord[];
  referrals: Referral[];
  settings: BusinessSettings;
  settingsExists: boolean;
}

export async function getSnapshot(): Promise<Snapshot> {
  const repo = getRepo();
  const [clients, services, appointments, transactions, loyaltyRecords, referrals, allSettings] = await Promise.all([
    repo.all("clients"), repo.all("services"), repo.all("appointments"),
    repo.all("transactions"), repo.all("loyalty_records"), repo.all("referrals"),
    repo.all("business_settings"),
  ]);
  // Defesa extra para instalações ainda não migradas: deriva o tipo legado sem alterar dados.
  const normalizedAppointments = appointments.map((a): Appointment => {
    if (a.appointment_type) return a;
    const type: AppointmentType = a.is_courtesy ? "complimentary"
      : a.service_kind === "manutencao" ? "maintenance"
      : a.service_kind === "remocao" ? "removal" : "application";
    return { ...a, appointment_type: type };
  });
  const normalizedTransactions = transactions.map((t) => ({ ...t, appointment_type: t.appointment_type ?? null }));
  const settings: BusinessSettings = allSettings.find((s) => s.id === SETTINGS_ID) ?? {
    ...DEFAULT_SETTINGS, admin_email: process.env.ADMIN_EMAIL || "", id: SETTINGS_ID,
    created_at: nowISO(), updated_at: nowISO(),
  };
  return {
    clients, services, appointments: normalizedAppointments, transactions: normalizedTransactions,
    loyalty_records: loyaltyRecords, referrals, settings,
    settingsExists: allSettings.some((row) => row.id === SETTINGS_ID),
  };
}

export function byId<T extends { id: string }>(rows: T[], id: string | null | undefined): T | undefined {
  return id ? rows.find((r) => r.id === id) : undefined;
}

export function clientName(s: Snapshot, id: string | null | undefined): string {
  return byId(s.clients, id)?.full_name ?? "Cliente removida";
}
