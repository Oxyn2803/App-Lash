import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Troca o código do link de recuperação por uma sessão autenticada (PKCE do Supabase). */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const requested = request.nextUrl.searchParams.get("proximo");
  const next = requested === "/redefinir-senha" ? "/redefinir-senha" : "/";
  if (!code) return NextResponse.redirect(new URL("/login", request.url));
  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(new URL("/redefinir-senha?erro=link", request.url));
  return NextResponse.redirect(new URL(next, request.url));
}
