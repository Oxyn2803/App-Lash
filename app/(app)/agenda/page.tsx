import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getSnapshot } from "@/lib/services/snapshot";
import { fmtDate, fmtLongDate, monthLabel, monthRange, shiftDate, todayISO, weekRange, isoDate, parseDate, addDays } from "@/lib/dates";
import { APPOINTMENT_TYPE_LABEL, type Appointment } from "@/lib/types";
import { PageHeader, SectionTitle } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/misc";
import { AppointmentForm } from "@/components/forms/appointment-form";
import { AppointmentCard } from "@/components/appointment-card";
import { readParams, type SearchParams } from "@/lib/search-params";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Agenda" };

const views = [{ key: "dia", label: "Dia" }, { key: "semana", label: "Semana" }, { key: "mes", label: "Mês" }] as const;

export default async function AgendaPage({ searchParams }: { searchParams: SearchParams }) {
  const p = await readParams(searchParams);
  const view = (["dia", "semana", "mes"].includes(p.view) ? p.view : "semana") as "dia" | "semana" | "mes";
  const base = p.data && /^\d{4}-\d{2}-\d{2}$/.test(p.data) ? p.data : todayISO();
  const s = await getSnapshot();
  const [from, to] = view === "dia" ? [base, base] : view === "semana" ? weekRange(base) : monthRange(base);
  const step = view === "dia" ? 1 : view === "semana" ? 7 : 31;
  const prev = view === "mes" ? isoDate(new Date(parseDate(base).getFullYear(), parseDate(base).getMonth() - 1, 1)) : shiftDate(base, -step);
  const next = view === "mes" ? isoDate(new Date(parseDate(base).getFullYear(), parseDate(base).getMonth() + 1, 1)) : shiftDate(base, step);
  const query = (data: string, v = view) => `/agenda?view=${v}&data=${data}`;
  const appointments = s.appointments.filter((a) => a.date >= from && a.date <= to).sort((a, b) => `${a.date}${a.start_time}`.localeCompare(`${b.date}${b.start_time}`));
  const days: string[] = [];
  for (let d = from; d <= to; d = isoDate(addDays(parseDate(d), 1))) days.push(d);

  return (
    <>
      <PageHeader eyebrow="Organização" title="Agenda" description={view === "mes" ? monthLabel(base) : view === "dia" ? fmtLongDate(base) : `${fmtDate(from, "d 'de' MMM")} a ${fmtDate(to, "d 'de' MMM")}`}
        actions={<AppointmentForm clients={s.clients} services={s.services} defaultDate={base} />} />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <div className="flex rounded-xl bg-[var(--surface-2)] p-1">
          {views.map((v) => (
            <Link key={v.key} href={query(base, v.key)} className={cn("btn btn-sm", view === v.key ? "btn-primary" : "btn-ghost")}>{v.label}</Link>
          ))}
        </div>
        <div className="flex items-center gap-1 ml-auto">
          <Link href={query(todayISO())} className="btn btn-sm btn-outline">Hoje</Link>
          <Link href={query(prev)} className="btn btn-icon btn-outline btn-sm" aria-label="Período anterior"><ChevronLeft size={17} /></Link>
          <Link href={query(next)} className="btn btn-icon btn-outline btn-sm" aria-label="Próximo período"><ChevronRight size={17} /></Link>
        </div>
      </div>

      {view === "mes" ? (
        <>
          {/* No iPhone, a grade de 7 colunas ficaria compacta demais: lista de dias primeiro. */}
          <div className="sm:hidden"><MonthList days={days} appointments={appointments} /></div>
          <div className="hidden sm:block"><MonthGrid days={days} appointments={appointments} /></div>
        </>
      ) : (
        <div className="space-y-5">
          {days.map((day) => {
            const list = appointments.filter((a) => a.date === day);
            if (!list.length && view === "semana") return (
              <div key={day} className="flex items-center gap-3 rounded-xl border border-dashed border-[var(--border)] px-4 py-3 text-sm text-[var(--muted)]">
                <span className="font-medium text-[var(--foreground)]">{fmtDate(day, "EEEE, d 'de' MMM")}</span> · sem agendamentos
              </div>
            );
            return (
              <section key={day}>
                <div className="mb-2 flex items-center gap-2">
                  <h2 className="font-display text-lg">{fmtDate(day, "EEEE, d 'de' MMMM")}</h2>
                  {day === todayISO() && <Badge tone="primary">Hoje</Badge>}
                  <span className="text-xs text-[var(--muted)]">{list.length} agendamento(s)</span>
                </div>
                {list.length ? <div className="space-y-3">{list.map((a) => <AppointmentCard key={a.id} appointment={a} s={s} />)}</div> :
                  <EmptyState title="Dia livre" description="Nenhum atendimento agendado para esta data." />}
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}

function MonthList({ days, appointments }: { days: string[]; appointments: Appointment[] }) {
  const withItems = days.filter((day) => appointments.some((a) => a.date === day));
  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-4 py-3">
        <SectionTitle title="Dias com atendimentos" description={`${withItems.length} dia(s) no mês`} />
      </div>
      {withItems.length === 0 ? <EmptyState title="Mês livre" description="Nenhum atendimento agendado neste mês." /> : (
        <ul className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
          {withItems.map((day) => {
            const list = appointments.filter((a) => a.date === day);
            return (
              <li key={day}>
                <Link href={`/agenda?view=dia&data=${day}`} className="flex min-h-[60px] items-center gap-3 px-4 py-3">
                  <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-sm font-semibold tabular",
                    day === todayISO() ? "bg-[var(--primary)] text-[var(--primary-foreground)]" : "bg-[var(--surface-2)]")}>{Number(day.slice(8))}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{fmtDate(day, "EEEE, d 'de' MMM")}</span>
                    <span className="block truncate text-xs text-[var(--muted)]">{list.map((a) => `${a.start_time} ${APPOINTMENT_TYPE_LABEL[a.appointment_type]} · ${a.service_name}`).join(" · ")}</span>
                  </span>
                  <Badge tone="primary">{list.length}</Badge>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function MonthGrid({ days, appointments }: { days: string[]; appointments: Appointment[] }) {
  const first = parseDate(days[0]);
  const pad = (first.getDay() + 6) % 7; // segunda como primeiro dia
  const cells: (string | null)[] = [...Array(pad).fill(null), ...days];
  while (cells.length % 7) cells.push(null);
  return (
    <div className="card overflow-hidden">
      <div className="grid grid-cols-7 border-b border-[var(--border)] bg-[var(--surface-2)] text-center text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
        {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((d) => <div key={d} className="py-2">{d}</div>)}
      </div>
      <div className="grid grid-cols-7">
        {cells.map((day, i) => {
          const list = day ? appointments.filter((a) => a.date === day) : [];
          return (
            <div key={i} className={cn("min-h-[96px] border-b border-r border-[var(--border)] p-2", !day && "bg-[var(--surface-2)]/50")}>
              {day && <>
                <Link href={`/agenda?view=dia&data=${day}`} className={cn("inline-flex h-6 w-6 items-center justify-center rounded-full text-xs tabular", day === todayISO() ? "bg-[var(--primary)] font-bold text-white" : "hover:bg-[var(--surface-2)]")}>{Number(day.slice(8))}</Link>
                <div className="mt-1 space-y-1">
                  {list.slice(0, 3).map((a) => (
                    <Link key={a.id} href={`/agenda?view=dia&data=${day}`} className={cn("block truncate rounded-md px-1 py-0.5 text-[11px] font-medium",
                      a.status === "cancelado" || a.status === "nao_compareceu" ? "bg-[var(--danger-soft)] text-[var(--danger)] line-through" :
                      a.status === "concluido" ? "bg-[var(--success-soft)] text-[var(--success)]" : "bg-[var(--primary-soft)] text-[var(--primary)]")}>
                      {a.start_time} {APPOINTMENT_TYPE_LABEL[a.appointment_type]} · {a.service_name}
                    </Link>
                  ))}
                  {list.length > 3 && <span className="text-[10px] text-[var(--muted)]">+{list.length - 3} mais</span>}
                </div>
              </>}
            </div>
          );
        })}
      </div>
      <p className="px-4 py-3 text-xs text-[var(--muted)]">Toque em um dia para ver os detalhes.</p>
    </div>
  );
}
