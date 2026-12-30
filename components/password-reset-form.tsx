"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Eye, EyeOff, Loader2, LockKeyhole } from "lucide-react";
import { updatePasswordAction } from "@/app/actions";
import { safeAction } from "@/lib/action-result";

export function PasswordResetForm() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const router = useRouter();
  return (
    <form className="space-y-4" onSubmit={async (e) => {
      e.preventDefault();
      setError(null);
      if (password !== confirm) { setError("As senhas não coincidem."); return; }
      setPending(true);
      const result = await safeAction(() => updatePasswordAction(password));
      if (!result.ok) { setError(result.error); setPending(false); return; }
      toast.success("Senha atualizada.");
      router.replace("/"); router.refresh();
    }}>
      <div>
        <label className="label" htmlFor="new-password">Nova senha</label>
        <div className="relative">
          <LockKeyhole size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]" aria-hidden />
          <input id="new-password" className="field pl-10 pr-12" type={show ? "text" : "password"} value={password}
            onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" placeholder="Mínimo de 8 caracteres"
            aria-invalid={Boolean(error)} aria-describedby={error ? "reset-error" : undefined} required minLength={8} />
          <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Ocultar senha" : "Mostrar senha"}
            className="focus-ring absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--muted)] hover:bg-[var(--surface-2)]">
            {show ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        </div>
      </div>
      <div>
        <label className="label" htmlFor="confirm-password">Confirmar nova senha</label>
        <input id="confirm-password" className="field" type={show ? "text" : "password"} value={confirm}
          onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required minLength={8} />
      </div>
      {error && <p id="reset-error" role="alert" className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-3 py-2.5 text-sm text-[var(--danger)]">{error}</p>}
      <button type="submit" disabled={pending} className="btn btn-primary w-full">
        {pending ? <Loader2 size={17} className="animate-spin" /> : <LockKeyhole size={16} />}
        {pending ? "Salvando…" : "Definir nova senha"}
      </button>
    </form>
  );
}
