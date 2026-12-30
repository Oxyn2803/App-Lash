import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function Kpi({ label, value, icon: Icon, tone = "primary", hint }: {
  label: string; value: string; icon: LucideIcon; tone?: "primary" | "success" | "warning" | "neutral"; hint?: string;
}) {
  const tones = {
    primary: "text-[var(--primary)] bg-[var(--primary-soft)]",
    success: "text-[var(--success)] bg-[var(--success-soft)]",
    warning: "text-[var(--warning)] bg-[var(--warning-soft)]",
    neutral: "text-[var(--muted)] bg-[var(--surface-2)]",
  };
  return (
    <div className="card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-[var(--muted)]">{label}</p>
        <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-xl", tones[tone])}><Icon size={16} /></span>
      </div>
      <p className="mt-2 font-display text-2xl leading-tight tabular sm:text-[26px]">{value}</p>
      {hint && <p className="mt-1 text-xs text-[var(--muted)]">{hint}</p>}
    </div>
  );
}

export function MoneyRow({ label, value, strong, tone }: { label: string; value: string; strong?: boolean; tone?: "danger" | "success" }) {
  return (
    <div className={cn("flex items-center justify-between gap-3 py-2 text-sm", strong && "font-semibold")}>
      <span className="text-[var(--muted)]">{label}</span>
      <span className={cn("tabular", tone === "danger" ? "text-[var(--danger)]" : tone === "success" ? "text-[var(--success)]" : "")}>{value}</span>
    </div>
  );
}
