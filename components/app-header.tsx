"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, LogOut, Settings2, Sparkles, Crown, CalendarDays, Users, ChartNoAxesCombined, LayoutDashboard } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTrigger, DialogClose } from "@/components/ui/dialog";
import { ThemeToggle } from "@/components/theme-toggle";
import { logoutAction } from "@/app/actions";

const extra = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/agenda", label: "Agenda", icon: CalendarDays },
  { href: "/clientes", label: "Clientes", icon: Users },
  { href: "/servicos", label: "Serviços", icon: Sparkles },
  { href: "/financeiro", label: "Financeiro", icon: ChartNoAxesCombined },
  { href: "/fidelidade", label: "Fidelidade", icon: Crown },
  { href: "/configuracoes", label: "Configurações", icon: Settings2 },
];

export function AppHeader({ business, email, localMode }: { business: string; email: string; localMode: boolean }) {
  const pathname = usePathname();
  const current = extra.find((i) => (i.href === "/" ? pathname === "/" : pathname.startsWith(i.href)));
  return (
    <header className="no-print sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--background)]/85 backdrop-blur-xl pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-6">
        <div className="lg:hidden flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--primary)] text-white font-display text-lg">D</div>
        <div className="min-w-0 flex-1">
          <p className="font-display text-[17px] leading-tight truncate lg:text-lg">{current?.label ?? business}</p>
          <p className="text-[10px] uppercase tracking-[0.14em] text-[var(--muted)] truncate">{business}</p>
        </div>
        {localMode && <span className="badge badge-warning hidden sm:inline-flex">Modo local</span>}
        <ThemeToggle />
        <Dialog>
          <DialogTrigger asChild>
            <button className="btn btn-ghost btn-icon" aria-label="Abrir menu"><Menu size={20} /></button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-sm">
            <DialogHeader title="Menu" description={email} />
            <div className="space-y-1">
              {extra.map(({ href, label, icon: Icon }) => (
                <DialogClose asChild key={href}>
                  <Link href={href} className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium hover:bg-[var(--surface-2)]">
                    <Icon size={18} className="text-[var(--muted)]" /> {label}
                  </Link>
                </DialogClose>
              ))}
            </div>
            <div className="hairline my-4" />
            <form action={logoutAction}>
              <button type="submit" className="btn btn-outline w-full"><LogOut size={16} /> Sair da conta</button>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </header>
  );
}
