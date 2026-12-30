"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { KeyRound, LockKeyhole, Mail } from "lucide-react";
import { loginAction } from "@/app/actions";

export function LoginForm({ localMode, email, password }: { localMode: boolean; email: string; password?: string }) {
  const [pending, setPending] = useState(false);
  const [mail, setMail] = useState(email);
  const [pass, setPass] = useState("");
  const router = useRouter();
  return (
    <form onSubmit={async (e) => {
      e.preventDefault();
      setPending(true);
      const result = await loginAction(mail, pass);
      if (result.ok) { toast.success("Bem-vinda!"); router.replace("/"); router.refresh(); }
      else { toast.error(result.error); setPending(false); }
    }} className="space-y-4">
      <div>
        <span className="label">E-mail</span>
        <div className="relative">
          <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
          <input className="field pl-10" type="email" autoComplete="username" inputMode="email" value={mail} onChange={(e) => setMail(e.target.value)} placeholder="seu@email.com" required />
        </div>
      </div>
      <div>
        <span className="label">Senha</span>
        <div className="relative">
          <LockKeyhole size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
          <input className="field pl-10" type="password" autoComplete="current-password" value={pass} onChange={(e) => setPass(e.target.value)} placeholder="••••••••" required />
        </div>
      </div>
      <button type="submit" disabled={pending} className="btn btn-primary w-full"><KeyRound size={16} /> {pending ? "Entrando…" : "Entrar"}</button>
      {localMode && password && (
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
