import Link from "next/link";
import { Compass } from "lucide-react";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <div className="card max-w-sm p-8">
        <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)]"><Compass size={22} /></span>
        <h1 className="font-display text-2xl">Página não encontrada</h1>
        <p className="mt-2 text-sm text-[var(--muted)]">O endereço acessado não existe neste sistema privado.</p>
        <Link href="/" className="btn btn-primary mt-6">Voltar ao início</Link>
      </div>
    </main>
  );
}
