"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, ChartNoAxesCombined, Crown, LayoutDashboard, Settings2, Sparkles, Users } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { href: "/", label: "Início", icon: LayoutDashboard },
  { href: "/agenda", label: "Agenda", icon: CalendarDays },
  { href: "/clientes", label: "Clientes", icon: Users },
  { href: "/servicos", label: "Serviços", icon: Sparkles },
  { href: "/financeiro", label: "Financeiro", icon: ChartNoAxesCombined },
  { href: "/fidelidade", label: "Fidelidade", icon: Crown },
  { href: "/configuracoes", label: "Ajustes", icon: Settings2 },
];

export function Sidebar({ business }: { business: string }) {
  const pathname = usePathname();
  return (
    <aside className="no-print hidden lg:flex lg:w-64 xl:w-72 lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 border-r border-[var(--border)] bg-[var(--surface)]">
      <div className="px-6 pt-8 pb-7">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--primary)] text-white font-display text-lg">D</div>
          <div className="min-w-0">
            <p className="font-display text-[15px] leading-tight truncate">DUDA LASH</p>
            <p className="text-[10px] uppercase tracking-[0.18em] text-[var(--muted)]">Designer · Gestão</p>
          </div>
        </div>
      </div>
      <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
        {items.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link key={href} href={href} className={cn(
              "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
              active ? "bg-[var(--primary-soft)] text-[var(--primary)]" : "text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--foreground)]",
            )}>
              <Icon size={18} strokeWidth={active ? 2.2 : 1.8} />
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="px-5 py-5 text-xs text-[var(--muted)] border-t border-[var(--border)]">
        <p className="truncate font-medium text-[var(--foreground)]">{business}</p>
        <p className="mt-0.5">Sistema privado · Uso exclusivo</p>
      </div>
    </aside>
  );
}

export function BottomNav() {
  const pathname = usePathname();
  const mobile = [items[0], items[1], items[2], items[4], items[5]];
  return (
    <nav className="no-print lg:hidden fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-lg pb-[env(safe-area-inset-bottom)]">
      <div className="grid grid-cols-5">
        {mobile.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link key={href} href={href} className={cn(
              "flex min-h-[58px] flex-col items-center justify-center gap-1 px-1 text-[10px] font-medium",
              active ? "text-[var(--primary)]" : "text-[var(--muted)]",
            )}>
              <Icon size={20} strokeWidth={active ? 2.3 : 1.8} />
              <span className="truncate">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
