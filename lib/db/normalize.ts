import type { TableName, TableMap } from "./types";

/** Colunas NUMERIC no PostgreSQL. O PostgREST as devolve como número JSON (ex.: 80),
 *  enquanto o domínio e o modo local trabalham com strings de 2 casas ("80.00").
 *  Sem esta normalização, formulários que usam `.replace(".", ",")` quebram em produção. */
const NUMERIC_FIELDS: Partial<Record<TableName, readonly string[]>> = {
  appointments: ["price", "paid_amount", "direct_cost", "studio_share"],
  business_settings: ["studio_percentage", "referral_reward_value"],
  services: ["price", "maintenance_price"],
  transactions: ["amount"],
};

function toDecimalString(value: unknown): unknown {
  if (typeof value === "number" && Number.isFinite(value)) return value.toFixed(2);
  return value;
}

export function normalizeRow<K extends TableName>(table: K, row: TableMap[K]): TableMap[K] {
  const fields = NUMERIC_FIELDS[table];
  if (!fields?.length || !row || typeof row !== "object") return row;
  const out = { ...row } as Record<string, unknown>;
  for (const field of fields) out[field] = toDecimalString(out[field]);
  return out as unknown as TableMap[K];
}

export function normalizeRows<K extends TableName>(table: K, rows: TableMap[K][]): TableMap[K][] {
  if (!NUMERIC_FIELDS[table]?.length) return rows;
  return rows.map((row) => normalizeRow(table, row));
}
