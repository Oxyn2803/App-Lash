"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CalendarPlus, CheckCircle2, Pencil, TriangleAlert } from "lucide-react";
import { completeAppointmentAction, saveAppointmentAction, setMaintenancePriceAction } from "@/app/actions";
import { todayISO } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import {
  APPOINTMENT_TYPE_LABEL, APPOINTMENT_TYPE_OPTIONS, EXPENSE_CATEGORIES, LOCATION_LABEL, PAYMENT_LABEL,
  suggestedPrice, type Appointment, type AppointmentType, type Client, type Service,
} from "@/lib/types";
import { FormDialog } from "./form-dialog";
import { FieldWrap, FormGrid, Input, Select, Textarea } from "./fields";
import { ConflictNotice, FormError, SubmitButton, useActionForm } from "./use-action-form";
import { Badge } from "@/components/ui/misc";
import { safeAction } from "@/lib/action-result";

export function AppointmentForm({ clients, services, appointment, defaultDate, defaultClientId, defaultType }: {
  clients: Client[]; services: Service[]; appointment?: Appointment;
  defaultDate?: string; defaultClientId?: string; defaultType?: AppointmentType;
}) {
  const editing = Boolean(appointment);
  return (
    <FormDialog
      title={editing ? "Editar agendamento" : "Novo agendamento"}
      description={editing ? "Altere os dados do atendimento." : "Escolha o tipo de atendimento, a técnica e o horário."}
      triggerLabel={editing ? "Editar" : "Novo agendamento"}
      triggerIcon={editing ? Pencil : CalendarPlus}
      triggerVariant={editing ? "outline" : "primary"}
      wide
    >
      {(close) => <AppointmentFields clients={clients} services={services} appointment={appointment}
        defaultDate={defaultDate} defaultClientId={defaultClientId} defaultType={defaultType} close={close} />}
    </FormDialog>
  );
}

type Payload = Record<string, unknown>;

export function AppointmentFields({ clients, services, appointment, defaultDate, defaultClientId, defaultType, close }: {
  clients: Client[]; services: Service[]; appointment?: Appointment;
  defaultDate?: string; defaultClientId?: string; defaultType?: AppointmentType; close?: () => void;
}) {
  const { pending, error, conflict, setConflict, submit } = useActionForm({
    successMessage: appointment ? "Agendamento atualizado." : "Agendamento criado.", onSuccess: close,
  });
  const initialType = appointment?.appointment_type ?? defaultType ?? "application";
  const [type, setType] = useState<AppointmentType>(initialType);
  const techniques = services.filter((v) => v.active && v.kind === "aplicacao");
  const removals = services.filter((v) => v.active && v.kind === "remocao");
  const optionsFor = (t: AppointmentType) => t === "removal" ? removals : techniques;
  const initialService = appointment?.service_id ?? optionsFor(initialType)[0]?.id ?? "";
  const [serviceId, setServiceId] = useState(initialService);
  const serviceNow = services.find((v) => v.id === serviceId);
  const [price, setPrice] = useState(appointment?.price ?? suggestedPrice(serviceNow, initialType) ?? "0.00");
  const [duration, setDuration] = useState<number>(appointment ? durationOf(appointment) : (type === "maintenance" ? 60 : serviceNow?.duration_minutes ?? 90));
  const [last, setLast] = useState<Payload | null>(null);

  const suggested = suggestedPrice(serviceNow, type);
  const missingMaintenance = type === "maintenance" && !serviceNow?.maintenance_price;

  function onType(next: AppointmentType) {
    setType(next);
    const list = optionsFor(next);
    const nextService = list.find((v) => v.id === serviceId) ?? list[0];
    setServiceId(nextService?.id ?? "");
    setPrice(suggestedPrice(nextService, next) ?? "");
    setDuration(next === "maintenance" ? 60 : nextService?.duration_minutes ?? 90);
  }
  function onService(id: string) {
    setServiceId(id);
    const svc = services.find((v) => v.id === id);
    setPrice(suggestedPrice(svc, type) ?? "");
    if (svc) setDuration(type === "maintenance" ? Math.min(60, svc.duration_minutes) : svc.duration_minutes);
  }
  function build(f: FormData): Payload {
    return {
      appointment_type: type, client_id: f.get("client_id"), service_id: f.get("service_id"),
      date: f.get("date"), start_time: f.get("start_time"), duration_minutes: Number(f.get("duration_minutes")),
      location: f.get("location"), price: f.get("price"), payment_method: f.get("payment_method") || null,
      notes: f.get("notes"), status: f.get("status"),
    };
  }

  const priceLabel = (svc: Service) => {
    if (type === "complimentary") return svc.name;
    const value = type === "maintenance" ? svc.maintenance_price : svc.price;
    return `${svc.name} · ${value ? formatBRL(value) : "Não configurado"}`;
  };

  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      const payload = build(new FormData(e.currentTarget));
      setLast(payload);
      submit(() => saveAppointmentAction(payload, appointment?.id));
    }} className="space-y-4">
      <FormGrid>
        <FieldWrap label="Cliente *">
          <Select name="client_id" defaultValue={appointment?.client_id ?? defaultClientId ?? ""} placeholder="Selecione" required
            options={clients.filter((c) => c.status === "ativo" || c.id === appointment?.client_id).map((c) => ({ value: c.id, label: c.full_name }))} />
        </FieldWrap>
        <FieldWrap label="Tipo de atendimento *">
          <Select value={type} onChange={(e) => onType(e.target.value as AppointmentType)} options={APPOINTMENT_TYPE_OPTIONS} required />
        </FieldWrap>
        <FieldWrap label={type === "removal" ? "Serviço de remoção *" : "Técnica *"}>
          <Select name="service_id" value={serviceId} onChange={(e) => onService(e.target.value)} placeholder="Selecione" required
            options={optionsFor(type).map((svc) => ({ value: svc.id, label: priceLabel(svc) }))} />
        </FieldWrap>
        <FieldWrap label="Preço sugerido" hint={type === "maintenance" ? "Preço de manutenção da técnica" : type === "application" ? "Preço da aplicação completa" : undefined}>
          <div className="field flex items-center justify-between bg-[var(--surface-2)] text-sm">
            <span className="tabular font-semibold">{suggested ? formatBRL(suggested) : "—"}</span>
            <Badge tone={type === "maintenance" ? "warning" : "primary"}>{APPOINTMENT_TYPE_LABEL[type]}</Badge>
          </div>
        </FieldWrap>
        <FieldWrap label="Data *"><Input name="date" type="date" defaultValue={appointment?.date ?? defaultDate ?? todayISO()} required /></FieldWrap>
        <FieldWrap label="Horário *"><Input name="start_time" type="time" defaultValue={appointment?.start_time ?? "09:00"} required /></FieldWrap>
        <FieldWrap label="Duração (min)">
          <Input name="duration_minutes" type="number" inputMode="numeric" min={15} max={600} value={duration} onChange={(e) => setDuration(Number(e.target.value))} required />
        </FieldWrap>
        <FieldWrap label="Local *">
          <Select name="location" defaultValue={appointment?.location ?? "casa"} options={Object.entries(LOCATION_LABEL).map(([value, label]) => ({ value, label }))} />
        </FieldWrap>
        <FieldWrap label="Valor (R$) *" hint="Preço combinado: editável e preservado no histórico.">
          <Input name="price" inputMode="decimal" value={price.replace(".", ",")} onChange={(e) => setPrice(e.target.value)} placeholder="0,00" required />
        </FieldWrap>
        <FieldWrap label="Forma de pagamento" hint="Opcional: pode ser confirmada na conclusão.">
          <Select name="payment_method" defaultValue={appointment?.payment_method ?? ""} placeholder="Não informada"
            options={Object.entries(PAYMENT_LABEL).map(([value, label]) => ({ value, label }))} />
        </FieldWrap>
        <FieldWrap label="Status">
          <Select name="status" defaultValue={appointment?.status === "confirmado" ? "confirmado" : "agendado"}
            options={[{ value: "agendado", label: "Agendado" }, { value: "confirmado", label: "Confirmado" }]} />
        </FieldWrap>
      </FormGrid>

      <details className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-4 py-3 text-sm">
        <summary className="cursor-pointer font-medium">
          Ver preços de {type === "maintenance" ? "manutenção" : type === "removal" ? "remoção" : "aplicação completa"}
        </summary>
        <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
          {optionsFor(type).map((svc) => {
            const value = type === "complimentary" ? null : type === "maintenance" ? svc.maintenance_price : svc.price;
            return <li key={svc.id} className="flex justify-between gap-2 text-xs text-[var(--muted)]">
              <span>{svc.name}</span><span className="tabular">{value ? formatBRL(value) : type === "maintenance" ? "Não configurado" : "—"}</span>
            </li>;
          })}
        </ul>
      </details>

      {missingMaintenance && serviceNow && (
        <MaintenancePriceConfig service={serviceNow} onConfigured={(value) => setPrice(value.replace(".", ","))} />
      )}

      <FieldWrap label="Observações">
        <Textarea name="notes" defaultValue={appointment?.notes ?? ""} placeholder="Detalhes do atendimento…" />
      </FieldWrap>
      <FormError error={error} />
      {conflict && <ConflictNotice message={conflict} pending={pending} onConfirm={() => {
        if (last) { setConflict(null); submit(() => saveAppointmentAction({ ...last, force: true }, appointment?.id)); }
      }} />}
      <div className="flex justify-end pt-1"><SubmitButton pending={pending} label={appointment ? "Salvar alterações" : "Criar agendamento"} /></div>
    </form>
  );
}

function MaintenancePriceConfig({ service, onConfigured }: { service: Service; onConfigured: (value: string) => void }) {
  const [value, setValue] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  return (
    <div className="rounded-xl border border-[var(--warning)]/35 bg-[var(--warning-soft)] p-4 text-sm text-[var(--warning)]">
      <div className="flex items-start gap-2"><TriangleAlert size={17} className="mt-0.5 shrink-0" />
        <p><strong>Preço de manutenção não configurado</strong> para {service.name}. O preço da aplicação completa <strong>não</strong> será usado. Defina o valor antes de salvar o agendamento.</p>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <input className="field min-w-[140px] flex-1" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} placeholder="Ex.: 60,00" aria-label="Preço de manutenção da técnica" />
        <button type="button" className="btn btn-sm btn-outline" disabled={pending} onClick={() => startTransition(async () => {
          const result = await safeAction(() => setMaintenancePriceAction(service.id, value));
          if (result.ok) { toast.success("Preço de manutenção configurado."); onConfigured(String((result.data as { maintenance_price?: string })?.maintenance_price ?? value)); router.refresh(); }
          else toast.error(result.error);
        })}>{pending ? "Salvando…" : "Salvar preço da técnica"}</button>
        <Link href="/servicos" className="btn btn-sm btn-ghost">Ir para Serviços</Link>
      </div>
    </div>
  );
}

function durationOf(a: Appointment): number {
  const [h1, m1] = a.start_time.split(":").map(Number);
  const [h2, m2] = a.end_time.split(":").map(Number);
  return Math.max(60, (h2 * 60 + m2) - (h1 * 60 + m1));
}

/* --------------------------- Concluir atendimento -------------------------- */

export function CompleteForm({ appointment, availableCredits }: { appointment: Appointment; availableCredits: number }) {
  return (
    <FormDialog title="Concluir atendimento" description="Registre o pagamento e atualize o histórico da cliente."
      triggerLabel="Concluir" triggerIcon={CheckCircle2} triggerVariant="primary">
      {(close) => <CompleteFields appointment={appointment} availableCredits={availableCredits} close={close} />}
    </FormDialog>
  );
}

function CompleteFields({ appointment, availableCredits, close }: { appointment: Appointment; availableCredits: number; close: () => void }) {
  const { pending, error, submit } = useActionForm({ successMessage: "Atendimento concluído e histórico atualizado.", onSuccess: close });
  const lockedCourtesy = appointment.appointment_type === "complimentary" || appointment.is_courtesy;
  const [courtesy, setCourtesy] = useState(lockedCourtesy);
  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      submit(() => completeAppointmentAction(appointment.id, {
        paid_amount: f.get("paid_amount"), payment_method: f.get("payment_method"),
        is_courtesy: courtesy, direct_cost: f.get("direct_cost") || "0",
        direct_cost_category: f.get("direct_cost_category"), notes: f.get("notes"),
      }));
    }} className="space-y-4">
      <div className="rounded-xl bg-[var(--surface-2)] p-4 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-medium">{appointment.service_name}</p>
          <Badge tone={appointment.appointment_type === "maintenance" ? "warning" : "primary"}>{APPOINTMENT_TYPE_LABEL[appointment.appointment_type]}</Badge>
        </div>
        <p className="mt-0.5 text-[var(--muted)]">{LOCATION_LABEL[appointment.location]} · preço combinado {formatBRL(appointment.price)}</p>
        {appointment.location === "estudio" && <p className="mt-1 text-xs text-[var(--muted)]">A parte do estúdio será calculada automaticamente.</p>}
      </div>
      <div className="flex items-center justify-between rounded-xl border border-[var(--border)] px-4 py-3">
        <div>
          <p className="text-sm font-medium">Cortesia / aplicação gratuita</p>
          <p className="text-xs text-[var(--muted)]">{availableCredits > 0 ? `${availableCredits} crédito(s) de fidelidade disponível(is)` : "Não gera receita nem contagem de fidelidade"}</p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={courtesy} disabled={lockedCourtesy} onChange={(e) => setCourtesy(e.target.checked)} className="h-5 w-5 accent-[var(--primary)]" />
        </label>
      </div>
      <FormGrid>
        <FieldWrap label="Valor recebido (R$) *">
          <Input name="paid_amount" inputMode="decimal" defaultValue={appointment.price.replace(".", ",")} disabled={courtesy} required={!courtesy} />
        </FieldWrap>
        <FieldWrap label="Forma de pagamento">
          <Select name="payment_method" defaultValue={appointment.payment_method ?? "pix"} options={Object.entries(PAYMENT_LABEL).map(([value, label]) => ({ value, label }))} />
        </FieldWrap>
        <FieldWrap label="Custo direto de materiais (R$)" hint="Descontado apenas deste procedimento.">
          <Input name="direct_cost" inputMode="decimal" defaultValue="0,00" />
        </FieldWrap>
        <FieldWrap label="Categoria do custo">
          <Select name="direct_cost_category" defaultValue="Materiais descartáveis" options={EXPENSE_CATEGORIES.filter((c) => c !== "Parte do estúdio").map((c) => ({ value: c, label: c }))} />
        </FieldWrap>
      </FormGrid>
      <FieldWrap label="Observações do pagamento">
        <Textarea name="notes" defaultValue={appointment.notes ?? ""} placeholder="Opcional" />
      </FieldWrap>
      <FormError error={error} />
      <div className="flex items-center justify-between gap-2">
        {courtesy && <Badge tone="warning">Sem receita</Badge>}
        <div className="ml-auto"><SubmitButton pending={pending} label="Concluir e registrar" /></div>
      </div>
    </form>
  );
}
