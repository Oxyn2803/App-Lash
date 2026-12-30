"use client";
import { Eye } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTrigger } from "@/components/ui/dialog";
import { APPOINTMENT_TYPE_LABEL, LOCATION_LABEL, PAYMENT_LABEL, STATUS_LABEL, type Appointment } from "@/lib/types";
import { formatBRL } from "@/lib/money";
import { fmtDate } from "@/lib/dates";
import { appointmentResult } from "@/lib/finance";

export function AppointmentDetail({ appointment: a, clientName }: { appointment: Appointment; clientName: string }) {
  return (
    <Dialog>
      <DialogTrigger asChild><button className="btn btn-sm btn-outline"><Eye size={15} /> Detalhes</button></DialogTrigger>
      <DialogContent>
        <DialogHeader title="Detalhes do atendimento" description={clientName} />
        <dl className="space-y-2 text-sm">
          <Row label="Tipo de atendimento" value={APPOINTMENT_TYPE_LABEL[a.appointment_type]} />
          <Row label="Técnica" value={a.service_name} />
          <Row label="Data" value={`${fmtDate(a.date)} · ${a.start_time}–${a.end_time}`} />
          <Row label="Local" value={LOCATION_LABEL[a.location]} />
          <Row label="Status" value={STATUS_LABEL[a.status]} />
          <Row label="Preço combinado" value={formatBRL(a.price)} />
          <Row label="Valor recebido" value={a.is_courtesy ? "Cortesia (sem receita)" : formatBRL(a.paid_amount ?? a.price)} />
          {a.payment_method && <Row label="Pagamento" value={PAYMENT_LABEL[a.payment_method]} />}
          {a.location === "estudio" && <Row label="Parte do estúdio" value={`− ${formatBRL(a.studio_share ?? "0.00")}`} />}
          <Row label="Custos diretos" value={`− ${formatBRL(a.direct_cost ?? "0.00")}`} />
        </dl>
        <div className="mt-4 flex items-center justify-between rounded-xl bg-[var(--surface-2)] px-4 py-3">
          <span className="text-sm font-medium">Resultado estimado</span>
          <strong className="tabular">{formatBRL(appointmentResult(a))}</strong>
        </div>
        {a.notes && <p className="mt-4 rounded-xl bg-[var(--surface-2)] p-3 text-sm text-[var(--muted)]">{a.notes}</p>}
      </DialogContent>
    </Dialog>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] pb-2"><dt className="text-[var(--muted)]">{label}</dt><dd className="text-right font-medium tabular">{value}</dd></div>;
}
