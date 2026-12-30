import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Repository, TableMap } from "./types";

export const supabaseRepo: Repository = {
  mode: "supabase",
  async all(table) {
    const supabase = await createClient();
    const { data, error } = await supabase.from(table).select("*");
    if (error) throw new Error(error.message);
    return (data ?? []) as TableMap[typeof table][];
  },
  async insert(table, data) {
    const supabase = await createClient();
    const { data: row, error } = await supabase.from(table).insert(data as never).select("*").single();
    if (error) throw new Error(error.message);
    return row as TableMap[typeof table];
  },
  async update(table, id, patch) {
    const supabase = await createClient();
    const { data: row, error } = await supabase.from(table).update(patch as never).eq("id", id).select("*").single();
    if (error) throw new Error(error.message);
    return row as TableMap[typeof table];
  },
  async remove(table, id) {
    const supabase = await createClient();
    const { error } = await supabase.from(table).delete().eq("id", id);
    if (error) throw new Error(error.message);
  },
};
