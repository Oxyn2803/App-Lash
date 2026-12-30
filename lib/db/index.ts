import "server-only";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { localRepo } from "./local";
import { supabaseRepo } from "./supabase";
import type { Repository } from "./types";

export const isLocalMode = !isSupabaseConfigured && process.env.LOCAL_MODE === "1" && Boolean(process.env.ADMIN_PASSWORD);

export function getRepo(): Repository {
  return isSupabaseConfigured ? supabaseRepo : localRepo;
}

export function dataMode(): "supabase" | "local" | "unconfigured" {
  if (isSupabaseConfigured) return "supabase";
  if (isLocalMode) return "local";
  return "unconfigured";
}
