import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { isLocalMode } from "@/lib/db";

export const LOCAL_COOKIE = "duda_local_session";

export interface Session { email: string; mode: "supabase" | "local" }

function secret(): string { return process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD || ""; }
function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}
function localToken(email: string): string {
  const payload = Buffer.from(JSON.stringify({ email, exp: Date.now() + 1000 * 60 * 60 * 24 * 7 })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}
function verify(token: string | undefined): string | null {
  if (!token) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = sign(payload);
  const a = Buffer.from(sig); const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString()) as { email: string; exp: number };
    if (!parsed.email || parsed.exp < Date.now()) return null;
    return parsed.email;
  } catch { return null; }
}

export async function getSession(): Promise<Session | null> {
  if (isSupabaseConfigured) {
    const supabase = await createClient();
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user?.email) return null;
    const admin = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
    if (!admin || user.email.toLowerCase() !== admin) return null;
    return { email: user.email, mode: "supabase" };
  }
  if (isLocalMode) {
    const store = await cookies();
    const email = verify(store.get(LOCAL_COOKIE)?.value);
    return email ? { email, mode: "local" } : null;
  }
  return null;
}

export async function requireSession(): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

export async function signIn(email: string, password: string): Promise<{ ok: boolean; error?: string }> {
  const normalized = email.trim().toLowerCase();
  const admin = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  if (isSupabaseConfigured) {
    if (!admin || normalized !== admin) return { ok: false, error: "E-mail não autorizado." };
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithPassword({ email: normalized, password });
    if (error) return { ok: false, error: "E-mail ou senha incorretos." };
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || (admin && user.email?.toLowerCase() !== admin)) {
      await supabase.auth.signOut();
      return { ok: false, error: "Conta não autorizada." };
    }
    return { ok: true };
  }
  if (isLocalMode) {
    if (!admin || normalized !== admin) return { ok: false, error: "E-mail não autorizado." };
    if (password !== process.env.ADMIN_PASSWORD) return { ok: false, error: "E-mail ou senha incorretos." };
    const store = await cookies();
    store.set(LOCAL_COOKIE, localToken(normalized), {
      httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
      path: "/", maxAge: 60 * 60 * 24 * 7,
    });
    return { ok: true };
  }
  return { ok: false, error: "Aplicação não configurada. Verifique as variáveis de ambiente." };
}

export async function signOut(): Promise<void> {
  if (isSupabaseConfigured) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  } else {
    const store = await cookies();
    store.delete(LOCAL_COOKIE);
  }
}
