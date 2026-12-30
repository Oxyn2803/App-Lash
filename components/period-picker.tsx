"use client";
import { useRouter, useSearchParams, usePathname } from "next/navigation";

export function PeriodPicker({ period }: { period: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const update = (key: string, value?: string) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value); else next.delete(key);
    router.push(`${pathname}?${next.toString()}`);
  };
  const options = [
    { value: "mes", label: "Este mês" },
    { value: "semana", label: "Esta semana" },
    { value: "ano", label: "Este ano" },
    { value: "personalizado", label: "Personalizado" },
  ];
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select className="field !min-h-9 !w-auto !py-1.5 text-sm" value={period} onChange={(e) => update("periodo", e.target.value === "mes" ? undefined : e.target.value)} aria-label="Período dos indicadores">
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {period === "personalizado" && (
        <div className="flex items-center gap-2">
          <input type="date" className="field !min-h-9 !w-auto !py-1.5 text-sm" defaultValue={params.get("de") ?? ""} onChange={(e) => update("de", e.target.value)} aria-label="Data inicial" />
          <span className="text-xs text-[var(--muted)]">até</span>
          <input type="date" className="field !min-h-9 !w-auto !py-1.5 text-sm" defaultValue={params.get("ate") ?? ""} onChange={(e) => update("ate", e.target.value)} aria-label="Data final" />
        </div>
      )}
    </div>
  );
}
