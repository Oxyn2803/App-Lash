import Link from "next/link";
import { ArrowUpRight, CalendarPlus, Phone, Search, UserRound } from "lucide-react";
import { getSnapshot } from "@/lib/services/snapshot";
import { lastProcedure, loyaltyProgress } from "@/lib/services/metrics";
import { daysSince, fmtDate } from "@/lib/dates";
import { whatsappLink } from "@/lib/utils";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/misc";
import { ClientForm } from "@/components/forms/client-form";
import { ClientSearch } from "@/components/client-search";
import { readParams, type SearchParams } from "@/lib/search-params";

export const dynamic = "force-dynamic";
export const metadata = { title: "Clientes" };

export default async function ClientesPage({ searchParams }: { searchParams: SearchParams }) {
  const p = await readParams(searchParams);
  const s = await getSnapshot();
  const q = p.q.trim().toLowerCase();
  const clients = s.clients
    .filter((c) => (p.status === "todos" || c.status === p.status) && (!q || [c.full_name, c.phone ?? "", c.preferred_effect ?? "", c.preferred_mapping ?? ""].join(" ").toLowerCase().includes(q)))
    .sort((a, b) => a.full_name.localeCompare(b.full_name, "pt-BR"));

  return (
    <>
      <PageHeader eyebrow="Cadastros" title="Clientes" description={`${s.clients.filter((c) => c.status === "ativo").length} ativas · ${s.clients.length} no total`}
        actions={<ClientForm />} />
      <ClientSearch q={p.q} status={p.status} />
      {clients.length === 0 ? (
        <div className="card"><EmptyState title={q ? "Nenhuma cliente encontrada" : "Nenhuma cliente cadastrada"}
          description={q ? "Tente outro nome, telefone ou preferência." : "Comece cadastrando sua primeira cliente."}
          action={!q && <ClientForm />} /></div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {clients.map((c) => {
            const last = lastProcedure(s, c.id);
            const loyalty = loyaltyProgress(s, c.id);
            const link = whatsappLink(c.phone);
            return (
              <div key={c.id} className="card flex flex-col p-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--primary-soft)] font-display text-lg text-[var(--primary)]">
                    {c.full_name.trim().split(/\s+/).slice(0, 2).map((x) => x[0]).join("").toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <Link href={`/clientes/${c.id}`} className="font-display text-lg leading-tight hover:underline">{c.full_name}</Link>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      <Badge tone={c.status === "ativo" ? "success" : "neutral"}>{c.status === "ativo" ? "Ativa" : "Arquivada"}</Badge>
                      {c.preferred_mapping && <Badge tone="primary">{c.preferred_mapping}</Badge>}
                    </div>
                  </div>
                </div>
                <div className="mt-3 space-y-1.5 text-xs text-[var(--muted)]">
                  {c.phone && <p className="flex items-center gap-1.5"><Phone size={12} /> {c.phone}</p>}
                  <p className="flex items-center gap-1.5"><CalendarPlus size={12} /> Último: {last ? `${last.service_name} · ${fmtDate(last.date)} (${daysSince(last.date)} dias)` : "nenhum procedimento"}</p>
                  <p className="flex items-center gap-1.5"><UserRound size={12} /> Fidelidade: {loyalty ? `${loyalty.progresso}/${loyalty.threshold}` : `0/${s.settings.loyalty_threshold}`} · {loyalty?.disponiveis ?? 0} crédito(s)</p>
                </div>
                <div className="mt-4 flex gap-2 border-t border-[var(--border)] pt-3">
                  <Link href={`/clientes/${c.id}`} className="btn btn-sm btn-outline flex-1">Ver perfil <ArrowUpRight size={14} /></Link>
                  {link && <a href={link} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-ghost" aria-label="Abrir WhatsApp"><Phone size={15} /></a>}
                </div>
              </div>
            );
          })}
        </div>
      )}
      <p className="mt-4 text-xs text-[var(--muted)] flex items-center gap-1"><Search size={12} /> A busca considera nome, telefone, efeito e mapeamento.</p>
    </>
  );
}
