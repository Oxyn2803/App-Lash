import { redirect } from "next/navigation";
import { CalendarDays, LockKeyhole, Sparkles } from "lucide-react";
import { getSession } from "@/lib/auth";
import { dataMode } from "@/lib/db";
import { LoginForm } from "@/components/login-form";
import { SetupInstructions } from "@/components/setup-instructions";
import { ThemeToggle } from "@/components/theme-toggle";

export const metadata = { title: "Acesso" };
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const session = await getSession();
  if (session) redirect("/");
  const mode = dataMode();
  return (
    <main className="flex min-h-dvh flex-col lg:flex-row">
      {/* Apresentação da marca */}
      <section className="relative flex flex-col justify-between overflow-hidden bg-[#101D3A] px-6 pb-8 pt-[max(2rem,env(safe-area-inset-top))] text-[#F8F7F4] sm:px-10 lg:w-[46%] lg:px-14 lg:py-14">
        <div className="flex items-center justify-between">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#DCE8F8]/35 font-display text-xl">D</span>
          <span className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#DCE8F8]/80">Sistema privado</span>
        </div>
        <div className="my-10 lg:my-0">
          <div className="mb-6 h-px w-14 bg-[#DCE8F8]/60" aria-hidden />
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#DCE8F8]/75">Studio de cílios</p>
          <h1 className="mt-3 font-display text-[2.6rem] leading-[1.08] sm:text-5xl lg:text-[3.6rem]">DUDA LASH<br />DESIGNER</h1>
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-[#DCE8F8]/80">
            Gestão elegante e organizada da rotina, das clientes e das finanças do seu estúdio.
          </p>
          <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-xs text-[#DCE8F8]/70">
            <span className="flex items-center gap-1.5"><CalendarDays size={14} /> Agenda</span>
            <span className="flex items-center gap-1.5"><Sparkles size={14} /> Clientes e técnicas</span>
            <span className="flex items-center gap-1.5"><LockKeyhole size={14} /> Dados protegidos</span>
          </div>
        </div>
        <p className="hidden text-xs text-[#DCE8F8]/55 lg:block">Uso exclusivo e confidencial · Acesso administrativo único</p>
      </section>

      {/* Formulário */}
      <section className="flex flex-1 flex-col px-5 py-8 sm:px-10 lg:justify-center lg:px-16 lg:py-14">
        <div className="mb-8 flex items-center justify-between lg:absolute lg:right-10 lg:top-8">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--muted)] lg:hidden">Acesso restrito</p>
          <ThemeToggle />
        </div>
        <div className="mx-auto w-full max-w-sm animate-rise">
          <div className="mb-7">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--primary)]">Área administrativa</p>
            <h2 className="mt-2 font-display text-3xl leading-tight">{mode === "unconfigured" ? "Configuração necessária" : "Entrar"}</h2>
            <p className="mt-1.5 text-sm text-[var(--muted)]">
              {mode === "unconfigured" ? "A aplicação ainda não está conectada ao banco de dados." : "Acesso exclusivo da profissional."}
            </p>
          </div>
          {mode === "unconfigured" ? <SetupInstructions /> : (
            <div className="card p-5 sm:p-6">
              <LoginForm localMode={mode === "local"} email={process.env.ADMIN_EMAIL || ""} password={mode === "local" ? process.env.ADMIN_PASSWORD || "" : undefined} />
            </div>
          )}
          <p className="mt-7 text-center text-xs text-[var(--muted)]">Uso exclusivo e confidencial · Dados protegidos</p>
        </div>
      </section>
    </main>
  );
}
