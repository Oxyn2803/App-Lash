import Link from "next/link";
import { Clock, MapPin, XCircle, Check, UserX, RotateCcw } from "lucide-react";
import { appointmentResult } from "@/lib/finance";
import { formatBRL } from "@/lib/money";
import { fmtDate } from "@/lib/dates";
import { APPOINTMENT_TYPE_LABEL, LOCATION_LABEL, STATUS_LABEL, type Appointment } from "@/lib/types";
import { Badge } from "@/components/ui/misc";
import { ActionButton } from "@/components/action-buttons";
import { AppointmentForm, CompleteForm } from "@/components/forms/appointment-form";
import { AppointmentDetail } from "@/components/appointment-detail";
import { setAppointmentStatusAction } from "@/app/actions";
import { cn } from "@/lib/utils";
import type { Snapshot } from "@/lib/services/snapshot";

function statusTone(status: Appointment["status"]) {
  if (status === "concluido") return "success" as const;
  if (status === "cancelado" || status === "nao_compareceu") return "danger" as const;
  if (status === "confirmado") return "primary" as const;
  return "warning" as const;
}

export function AppointmentCard({ appointment: a, s, compact }: { appointment: Appointment; s: Snapshot; compact?: boolean }) {
  const client = s.clients.find((c) => c.id === a.client_id);
  const credits = s.loyalty_records.filter((r) => r.client_id === a.client_id && r.kind === "credito" && !r.used_at).length;
  const open = a.status === "agendado" || a.status === "confirmado";
  return (
    <div className={cn("card p-4", (a.status === "cancelado" || a.status === "nao_compareceu") && "opacity-70")}>
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)] tabular">
          <span className="text-base font-bold leading-none">{a.start_time}</span>
          <span className="text-[10px]">às {a.end_time}</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/clientes/${a.client_id}`} className="font-display text-lg leading-tight hover:underline">{client?.full_name ?? "Cliente"}</Link>
            <Badge tone={statusTone(a.status)}>{STATUS_LABEL[a.status]}</Badge>
            <Badge tone={a.appointment_type === "maintenance" ? "warning" : a.appointment_type === "complimentary" ? "success" : "primary"}>
              {APPOINTMENT_TYPE_LABEL[a.appointment_type]}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-[var(--foreground)]">Técnica: {a.service_name}</p>
          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--muted)]">
            <span className="flex items-center gap-1"><Clock size={12} /> {fmtDate(a.date)} · {a.start_time}–{a.end_time}</span>
            <span className="flex items-center gap-1"><MapPin size={12} /> {LOCATION_LABEL[a.location]}</span>
            <span className="tabular">{formatBRL(a.price)}</span>
          </div>
          {compact && a.status === "concluido" && (
            <div className="mt-2 text-xs text-[var(--muted)]">
              Valor recebido: <strong className="tabular text-[var(--foreground)]">{formatBRL(a.is_courtesy ? "0.00" : a.paid_amount ?? "0.00")}</strong>
            </div>
          )}
          {a.notes && <p className="mt-2 rounded-lg bg-[var(--surface-2)] px-3 py-2 text-xs text-[var(--muted)]">{a.notes}</p>}
          {a.status === "concluido" && (
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
              <span className="text-[var(--success)]">Recebido: <strong className="tabular">{formatBRL(a.is_courtesy ? "0.00" : a.paid_amount ?? a.price)}</strong></span>
              {a.location === "estudio" && <span className="text-[var(--muted)]">Estúdio: <strong className="tabular">{formatBRL(a.studio_share ?? "0.00")}</strong></span>}
              <span className="text-[var(--muted)]">Custos diretos: <strong className="tabular">{formatBRL(a.direct_cost ?? "0.00")}</strong></span>
              <span className="font-semibold">Resultado: <span className="tabular">{formatBRL(appointmentResult(a))}</span></span>
            </div>
          )}
        </div>
      </div>
      {!compact && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
          {open && <>
            <CompleteForm appointment={a} availableCredits={credits} />
            <AppointmentForm clients={s.clients} services={s.services} appointment={a} />
            {a.status === "agendado" && <ActionButton action={setAppointmentStatusAction.bind(null, a.id, "confirmado")} label="Confirmar" icon={Check} successMessage="Agendamento confirmado." />}
            <ActionButton action={setAppointmentStatusAction.bind(null, a.id, "cancelado")} label="Cancelar" variant="danger" icon={XCircle} confirmMessage="Cancelar este agendamento?" successMessage="Agendamento cancelado." />
            <ActionButton action={setAppointmentStatusAction.bind(null, a.id, "nao_compareceu")} label="Não compareceu" variant="ghost" icon={UserX} confirmMessage="Marcar como não compareceu?" successMessage="Ausência registrada." />
          </>}
          {a.status === "concluido" && <AppointmentDetail appointment={a} clientName={client?.full_name ?? "Cliente"} />}
          {(a.status === "cancelado" || a.status === "nao_compareceu") && (
            <ActionButton action={setAppointmentStatusAction.bind(null, a.id, "agendado")} label="Reativar" icon={RotateCcw}
              confirmMessage="Reativar este agendamento? Ele voltará a aparecer como agendado." successMessage="Agendamento reativado." />
          )}
        </div>
      )}
    </div>
  );
}
