import "server-only";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { localRepo } from "./local";
import { supabaseRepo } from "./supabase";
import { normalizeRow, normalizeRows } from "./normalize";
import type { Repository, TableMap, TableName } from "./types";

export const isLocalMode = !isSupabaseConfigured && process.env.LOCAL_MODE === "1" && Boolean(process.env.ADMIN_PASSWORD);

/** Normaliza as colunas NUMERIC na fronteira de dados: qualquer repositório devolve
 *  exatamente o formato declarado nos tipos, independente de PostgREST ou arquivo local. */
function normalized(repo: Repository): Repository {
  return {
    mode: repo.mode,
    all: async <K extends TableName>(table: K) => normalizeRows(table, await repo.all(table)),
    insert: async <K extends TableName>(table: K, data: Partial<TableMap[K]>) => normalizeRow(table, await repo.insert(table, data)),
    update: async <K extends TableName>(table: K, id: string, patch: Partial<TableMap[K]>) => normalizeRow(table, await repo.update(table, id, patch)),
    remove: async <K extends TableName>(table: K, id: string) => repo.remove(table, id),
  };
}

export function getRepo(): Repository {
  return normalized(isSupabaseConfigured ? supabaseRepo : localRepo);
}

export function dataMode(): "supabase" | "local" | "unconfigured" {
  if (isSupabaseConfigured) return "supabase";
  if (isLocalMode) return "local";
  return "unconfigured";
}
