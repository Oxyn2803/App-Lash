"use client";
import { Pencil, Plus } from "lucide-react";
import { saveServiceAction } from "@/app/actions";
import { KIND_LABEL, type Service } from "@/lib/types";
import { formatBRL } from "@/lib/money";
import { decimalText } from "@/lib/money";
import { FormDialog } from "./form-dialog";
import { FieldWrap, FormGrid, Input, Select, Textarea } from "./fields";
import { FormError, SubmitButton, useActionForm } from "./use-action-form";
import { Switch } from "@/components/ui/switch";
import { useState } from "react";

export function ServiceForm({ service }: { service?: Service }) {
  const editing = Boolean(service);
  return (
    <FormDialog
      title={editing ? "Editar serviço" : "Novo serviço"}
      description="Preços de aplicação e manutenção são independentes; alterações não afetam o histórico."
      triggerLabel={editing ? "Editar" : "Novo serviço"}
      triggerIcon={editing ? Pencil : Plus}
      triggerVariant={editing ? "outline" : "primary"}
    >
      {(close) => <ServiceFields service={service} close={close} />}
    </FormDialog>
  );
}

export function ServiceFields({ service, close }: { service?: Service; close?: () => void }) {
  const { pending, error, submit } = useActionForm({ successMessage: service ? "Serviço atualizado." : "Serviço cadastrado.", onSuccess: close });
  const [active, setActive] = useState(service?.active ?? true);
  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      submit(() => saveServiceAction({
        name: f.get("name"), kind: f.get("kind"), price: f.get("price"),
        maintenance_price: f.get("maintenance_price"), duration_minutes: Number(f.get("duration_minutes")),
        active, notes: f.get("notes"),
      }, service?.id));
    }} className="space-y-4">
      <FieldWrap label="Nome do serviço *">
        <Input name="name" defaultValue={service?.name} placeholder="Ex.: Volume Brasileiro" required maxLength={80} />
      </FieldWrap>
      <FormGrid>
        <FieldWrap label="Categoria">
          <Select name="kind" defaultValue={service?.kind ?? "aplicacao"} options={Object.entries(KIND_LABEL).map(([value, label]) => ({ value, label }))} />
        </FieldWrap>
        <FieldWrap label="Aplicação completa (R$) *" hint="Preço da aplicação; não é usado em manutenções.">
          <Input name="price" inputMode="decimal" defaultValue={service?.price ?? "0,00"} placeholder="0,00" required />
        </FieldWrap>
        <FieldWrap label="Manutenção (R$)" hint={service?.maintenance_price ? `Configurado: ${formatBRL(service.maintenance_price)}` : "Deixe em branco para não configurado."}>
          <Input name="maintenance_price" inputMode="decimal" defaultValue={decimalText(service?.maintenance_price)} placeholder="Não configurado" />
        </FieldWrap>
        <FieldWrap label="Duração (minutos)">
          <Input name="duration_minutes" type="number" inputMode="numeric" min={15} max={600} defaultValue={service?.duration_minutes ?? 90} required />
        </FieldWrap>
      </FormGrid>
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3 text-xs text-[var(--muted)]">
        A manutenção de cada técnica usa este valor, nunca o preço da aplicação. Se ficar em branco, a técnica será exibida como <strong className="text-[var(--foreground)]">não configurada</strong> e não poderá ser agendada como manutenção.
      </div>
      <FieldWrap label="Observações">
        <Textarea name="notes" defaultValue={service?.notes ?? ""} placeholder="Detalhes do procedimento…" />
      </FieldWrap>
      <div className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-4 py-3">
        <div>
          <p className="text-sm font-medium">Serviço ativo</p>
          <p className="text-xs text-[var(--muted)]">Aparece na criação de agendamentos</p>
        </div>
        <Switch checked={active} onCheckedChange={setActive} />
      </div>
      <FormError error={error} />
      <div className="flex justify-end"><SubmitButton pending={pending} label={service ? "Salvar alterações" : "Cadastrar serviço"} /></div>
    </form>
  );
}
