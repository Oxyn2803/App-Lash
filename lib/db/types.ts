import type {
  Appointment, BusinessSettings, Client, LoyaltyRecord, Profile, Referral, Service, Transaction,
} from "@/lib/types";

export interface TableMap {
  profiles: Profile;
  clients: Client;
  services: Service;
  appointments: Appointment;
  transactions: Transaction;
  loyalty_records: LoyaltyRecord;
  referrals: Referral;
  business_settings: BusinessSettings;
}

export type TableName = keyof TableMap;

export interface Repository {
  mode: "supabase" | "local";
  all<K extends TableName>(table: K): Promise<TableMap[K][]>;
  insert<K extends TableName>(table: K, data: Partial<TableMap[K]>): Promise<TableMap[K]>;
  update<K extends TableName>(table: K, id: string, patch: Partial<TableMap[K]>): Promise<TableMap[K]>;
  remove<K extends TableName>(table: K, id: string): Promise<void>;
}

export class DomainError extends Error {
  constructor(message: string) { super(message); this.name = "DomainError"; }
}
