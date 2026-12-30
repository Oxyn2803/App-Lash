import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { getSession } from "@/lib/auth";
import { PasswordResetForm } from "@/components/password-reset-form";

export const metadata = { title: "Redefinir senha" };
export const dynamic = "force-dynamic";

export default async function RedefinirSenhaPage({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  const session = await getSession();
  return (
    <main className="flex min-h-dvh items-center justify-center px-5 py-10">
      <div className="w-full max-w-sm animate-rise">
        <div className="mb-8 text-center">
          <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#101D3A] font-display text-xl text-[#F8F7F4]">D</span>
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--primary)]">DUDA LASH DESIGNER</p>
          <h1 className="mt-2 font-display text-3xl leading-tight">Nova senha</h1>
          <p className="mt-1.5 text-sm text-[var(--muted)]">Defina uma senha para a conta administrativa.</p>
        </div>
        <div className="card p-5 sm:p-6">
          {!session || erro ? (
            <div className="space-y-4 text-sm">
              <p className="flex items-start gap-2 rounded-xl bg-[var(--warning-soft)] px-3 py-2.5 text-[var(--warning)]">
                <ShieldCheck size={16} className="mt-0.5 shrink-0" />
                O link de recuperação é inválido ou expirou. Solicite um novo link na tela de acesso.
              </p>
              <Link href="/login" className="btn btn-outline w-full"><ArrowLeft size={15} /> Voltar para o login</Link>
            </div>
          ) : <PasswordResetForm />}
        </div>
        <p className="mt-7 text-center text-xs text-[var(--muted)]">Uso exclusivo e confidencial · Dados protegidos</p>
      </div>
    </main>
  );
}
