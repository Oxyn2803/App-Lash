"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, Eye, EyeOff, KeyRound, Loader2, LockKeyhole, Mail, ShieldCheck } from "lucide-react";
import { loginAction, requestPasswordResetAction } from "@/app/actions";
import { safeAction } from "@/lib/action-result";

export function LoginForm({ localMode, email, password }: { localMode: boolean; email: string; password?: string }) {
  const [pending, setPending] = useState(false);
  const [mail, setMail] = useState(email);
  const [pass, setPass] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recovering, setRecovering] = useState(false);
  const [sent, setSent] = useState(false);
  const router = useRouter();

  const passwordField = (
    <div className="relative">
      <LockKeyhole size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]" aria-hidden />
      <input id="login-password" className="field pl-10 pr-12" type={show ? "text" : "password"}
        autoComplete="current-password" value={pass} onChange={(e) => setPass(e.target.value)}
        placeholder="••••••••" aria-invalid={Boolean(error)} aria-describedby={error ? "login-error" : undefined} required />
      <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Ocultar senha" : "Mostrar senha"}
        className="focus-ring absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--muted)] hover:bg-[var(--surface-2)]">
        {show ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </div>
  );

  return (
    <form onSubmit={async (e) => {
      e.preventDefault();
      setError(null);
      setPending(true);
      if (recovering) {
        const result = await safeAction(() => requestPasswordResetAction(mail));
        setPending(false);
        if (!result.ok) { setError(result.error); return; }
        setSent(true);
        return;
      }
      const result = await safeAction(() => loginAction(mail, pass));
      if (result.ok) { toast.success("Bem-vinda!"); router.replace("/"); router.refresh(); }
      else { setError(result.error); toast.error(result.error); setPending(false); }
    }} className="space-y-4">
      {recovering && (
        <p className="flex items-start gap-2 rounded-xl bg-[var(--surface-2)] p-3 text-sm text-[var(--muted)]">
          <ShieldCheck size={16} className="mt-0.5 shrink-0 text-[var(--primary)]" />
          Informe o e-mail da conta administrativa. Enviaremos um link seguro para definir uma nova senha.
        </p>
      )}
      <div>
        <label className="label" htmlFor="login-email">E-mail</label>
        <div className="relative">
          <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]" aria-hidden />
          <input id="login-email" className="field pl-10" type="email" autoComplete="username" inputMode="email"
            value={mail} onChange={(e) => setMail(e.target.value)} placeholder="seu@email.com" required />
        </div>
      </div>
      {!recovering && <div><label className="label" htmlFor="login-password">Senha</label>{passwordField}</div>}

      {error && <p id="login-error" role="alert" className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-3 py-2.5 text-sm text-[var(--danger)]">{error}</p>}
      {sent && <p role="status" className="rounded-xl bg-[var(--success-soft)] px-3 py-2.5 text-sm text-[var(--success)]">
        Se o e-mail estiver autorizado, as instruções foram enviadas. Verifique sua caixa de entrada.
      </p>}

      <button type="submit" disabled={pending || sent} className="btn btn-primary w-full">
        {pending ? <Loader2 size={17} className="animate-spin" /> : <KeyRound size={16} />}
        {pending ? "Aguarde…" : recovering ? sent ? "Link solicitado" : "Enviar link de recuperação" : "Entrar"}
      </button>

      {!recovering && !localMode && (
        <button type="button" className="focus-ring mx-auto block text-sm font-medium text-[var(--primary)] hover:underline"
          onClick={() => { setRecovering(true); setError(null); }}>Esqueci minha senha</button>
      )}
      {recovering && (
        <button type="button" className="focus-ring mx-auto flex items-center gap-1.5 text-sm font-medium text-[var(--muted)] hover:text-[var(--foreground)]"
          onClick={() => { setRecovering(false); setSent(false); setError(null); }}><ArrowLeft size={14} /> Voltar para o login</button>
      )}

      {localMode && password && !recovering && (
        <div className="rounded-xl border border-[var(--warning)]/30 bg-[var(--warning-soft)] px-3 py-2.5 text-xs text-[var(--warning)]">
          <p className="font-semibold">Credenciais do modo local</p>
          <p className="mt-1">E-mail: <code className="select-all">{email || "(qualquer e-mail)"}</code></p>
          <p>Senha: <code className="select-all">{password}</code></p>
          <p className="mt-1 opacity-80">Exibidas apenas neste ambiente de desenvolvimento, nunca com Supabase configurado.</p>
        </div>
      )}
    </form>
  );
}
