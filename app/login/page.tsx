import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { dataMode } from "@/lib/db";
import { LoginForm } from "@/components/login-form";
import { SetupInstructions } from "@/components/setup-instructions";

export const metadata = { title: "Acesso" };
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const session = await getSession();
  if (session) redirect("/");
  const mode = dataMode();
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-5 py-10">
      <div className="w-full max-w-sm animate-rise">
        <div className="mb-9 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--primary)] font-display text-2xl text-white shadow-lg">D</div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.32em] text-[var(--primary)]">Sistema privado</p>
          <h1 className="mt-2 font-display text-3xl leading-tight">DUDA LASH DESIGNER</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">Gestão · Agenda · Clientes · Financeiro</p>
        </div>
        {mode === "unconfigured" ? <SetupInstructions /> : (
          <div className="card p-6">
            <h2 className="font-display text-xl">Entrar</h2>
            <p className="mb-5 mt-1 text-sm text-[var(--muted)]">Acesso exclusivo da profissional.</p>
            <LoginForm localMode={mode === "local"} email={process.env.ADMIN_EMAIL || ""} password={mode === "local" ? process.env.ADMIN_PASSWORD || "" : undefined} />
          </div>
        )}
        <p className="mt-7 text-center text-xs text-[var(--muted)]">Uso exclusivo e confidencial · Dados protegidos</p>
      </div>
    </main>
  );
}
