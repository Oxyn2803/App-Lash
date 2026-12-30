"use client";
import { useRouter, usePathname } from "next/navigation";
import { useState } from "react";
import { Search } from "lucide-react";

export function ClientSearch({ q, status }: { q: string; status: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [value, setValue] = useState(q);
  const go = (next: { q?: string; status?: string }) => {
    const params = new URLSearchParams();
    const search = next.q ?? value;
    const st = next.status ?? status;
    if (search) params.set("q", search);
    if (st !== "todos") params.set("status", st);
    router.push(`${pathname}${params.toString() ? `?${params}` : ""}`);
  };
  return (
    <form className="mb-5 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); go({}); }}>
      <div className="relative min-w-[200px] flex-1">
        <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
        <input className="field pl-10" value={value} onChange={(e) => setValue(e.target.value)} placeholder="Buscar cliente…" inputMode="search" aria-label="Buscar cliente" />
      </div>
      <select className="field !w-auto" value={status} onChange={(e) => go({ status: e.target.value })} aria-label="Filtrar por status">
        <option value="todos">Todas</option><option value="ativo">Ativas</option><option value="inativo">Arquivadas</option>
      </select>
      <button type="submit" className="btn btn-outline">Buscar</button>
    </form>
  );
}
