import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { DEFAULT_SERVICES, DEFAULT_SETTINGS, SETTINGS_ID } from "@/lib/types";
import { uuid } from "@/lib/utils";
import { nowISO } from "@/lib/dates";
import type { Repository, TableMap, TableName } from "./types";

type DB = { [K in TableName]: TableMap[K][] };

const FILE = process.env.LOCAL_DB_PATH
  ? path.resolve(process.env.LOCAL_DB_PATH)
  : path.join(process.cwd(), ".data", "local-db.json");
let queue: Promise<unknown> = Promise.resolve();

/** Preços da versão 1.0 — usados apenas para reconhecer valores nunca editados pela administradora. */
const LEGACY_PRICES: Record<string, string> = {
  "Fio a Fio": "80.00", "Híbrido": "90.00", "Volume Brasileiro": "100.00",
  "Volume Egípcio": "110.00", "Volume Russo": "120.00", "Mega Volume": "130.00", "Wet Look": "110.00",
};

function blank(): DB {
  return {
    profiles: [], clients: [], services: [], appointments: [],
    transactions: [], loyalty_records: [], referrals: [], business_settings: [],
  };
}

/** Seed inicial + atualização não destrutiva do catálogo (equivalente à migração 0002 no SQL). */
function seed(db: DB): DB {
  const stamp = nowISO();
  if (!db.business_settings.length) {
    db.business_settings.push({
      ...DEFAULT_SETTINGS, admin_email: process.env.ADMIN_EMAIL || "", id: SETTINGS_ID,
      created_at: stamp, updated_at: stamp,
    });
  }
  if (!db.services.length) {
    for (const s of DEFAULT_SERVICES) {
      db.services.push({
        id: uuid(), name: s.name, kind: s.kind, price: s.price,
        maintenance_price: s.maintenance_price, duration_minutes: s.duration_minutes,
        active: true, notes: null, created_at: stamp, updated_at: stamp,
      });
    }
  } else {
    for (const official of DEFAULT_SERVICES) {
      const existing = db.services.find((v) => v.name.toLowerCase() === official.name.toLowerCase());
      if (!existing) {
        db.services.push({
          id: uuid(), name: official.name, kind: official.kind, price: official.price,
          maintenance_price: official.maintenance_price, duration_minutes: official.duration_minutes,
          active: true, notes: null, created_at: stamp, updated_at: stamp,
        });
        continue;
      }
      let changed = false;
      // Só corrige o preço de aplicação se ele ainda for exatamente o valor antigo oficial.
      if (LEGACY_PRICES[official.name] && existing.price === LEGACY_PRICES[official.name] && existing.price !== official.price && !existing.maintenance_price) {
        existing.price = official.price; changed = true;
      }
      // Preenche o preço de manutenção oficial quando nunca foi configurado (Wet Look permanece NULL).
      if (official.maintenance_price && !existing.maintenance_price) {
        existing.maintenance_price = official.maintenance_price; changed = true;
      }
      if (official.kind === "aplicacao" && existing.kind !== "aplicacao") { existing.kind = "aplicacao"; changed = true; }
      if (changed) existing.updated_at = stamp;
    }
    // Serviço genérico "Manutenção" da v1.0: mantido para histórico, mas fora do catálogo ativo.
    for (const legacy of db.services.filter((v) => v.kind === "manutencao" && v.name === "Manutenção" && v.active)) {
      legacy.active = false;
      legacy.notes = "Legado da versão 1.0 — utilize o preço de manutenção da técnica em Serviços.";
      legacy.updated_at = stamp;
    }
  }
  // Backfill do tipo explícito em instalações locais antigas (sem apagar nada).
  for (const apt of db.appointments) {
    const row = apt as unknown as Record<string, unknown>;
    if (row.appointment_type) continue;
    row.appointment_type = apt.is_courtesy ? "complimentary"
      : apt.service_kind === "manutencao" ? "maintenance"
      : apt.service_kind === "remocao" ? "removal" : "application";
  }
  return db;
}

async function read(): Promise<DB> {
  try {
    const raw = await fs.readFile(FILE, "utf8");
    return seed({ ...blank(), ...(JSON.parse(raw) as Partial<DB>) });
  } catch {
    return seed(blank());
  }
}

async function write(db: DB): Promise<void> {
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  const tmp = `${FILE}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(db, null, 2), "utf8");
  await fs.rename(tmp, FILE);
}

/** Serializa todas as mutações para manter consistência em ambiente de desenvolvimento. */
function serial<T>(fn: (db: DB) => Promise<T> | T): Promise<T> {
  const next = queue.then(async () => {
    const db = await read();
    const result = await fn(db);
    await write(db);
    return result;
  });
  queue = next.catch(() => undefined);
  return next;
}

export const localRepo: Repository = {
  mode: "local",
  async all(table) { return (await read())[table] as never; },
  async insert(table, data) {
    return serial((db) => {
      const stamp = nowISO();
      const row = { ...data, id: data.id || uuid(), created_at: stamp, updated_at: stamp } as TableMap[typeof table];
      (db[table] as unknown[]).push(row);
      return row;
    });
  },
  async update(table, id, patch) {
    return serial((db) => {
      const list = db[table] as unknown as ({ id: string } & Record<string, unknown>)[];
      const idx = list.findIndex((r) => r.id === id);
      if (idx < 0) throw new Error(`Registro não encontrado em ${table}: ${id}`);
      list[idx] = { ...list[idx], ...patch, id, updated_at: nowISO() } as never;
      return list[idx] as unknown as TableMap[typeof table];
    });
  },
  async remove(table, id) {
    return serial((db) => {
      const list = db[table] as unknown as { id: string }[];
      const idx = list.findIndex((r) => r.id === id);
      if (idx >= 0) list.splice(idx, 1);
    });
  },
};
