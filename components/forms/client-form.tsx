"use client";
import { UserPlus, Pencil } from "lucide-react";
import { saveClientAction } from "@/app/actions";
import { todayISO } from "@/lib/dates";
import { EFFECT_OPTIONS, MAPPING_OPTIONS, type Client } from "@/lib/types";
import { FormDialog } from "./form-dialog";
import { FieldWrap, FormGrid, Input, Select, Textarea } from "./fields";
import { FormError, SubmitButton, useActionForm } from "./use-action-form";

export function ClientForm({ client }: { client?: Client }) {
  const editing = Boolean(client);
  return (
    <FormDialog
      title={editing ? "Editar cliente" : "Nova cliente"}
      description={editing ? "Atualize as informações cadastrais." : "Cadastro rápido, pensado para o iPhone."}
      triggerLabel={editing ? "Editar" : "Nova cliente"}
      triggerIcon={editing ? Pencil : UserPlus}
      triggerVariant={editing ? "outline" : "primary"}
    >
      {(close) => <ClientFields client={client} close={close} />}
    </FormDialog>
  );
}

export function ClientFields({ client, close }: { client?: Client; close?: () => void }) {
  const { pending, error, submit } = useActionForm({ successMessage: client ? "Cliente atualizada." : "Cliente cadastrada.", onSuccess: close });
  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      submit(() => saveClientAction({
        full_name: f.get("full_name"), phone: f.get("phone"), birth_date: f.get("birth_date"),
        joined_at: f.get("joined_at"), preferred_effect: f.get("preferred_effect"),
        preferred_mapping: f.get("preferred_mapping"), notes: f.get("notes"), status: f.get("status"),
      }, client?.id));
    }} className="space-y-4">
      <FieldWrap label="Nome completo *">
        <Input name="full_name" defaultValue={client?.full_name} placeholder="Nome e sobrenome" autoComplete="name" required maxLength={120} />
      </FieldWrap>
      <FormGrid>
        <FieldWrap label="Telefone / WhatsApp">
          <Input name="phone" type="tel" inputMode="tel" defaultValue={client?.phone ?? ""} placeholder="(19) 99999-9999" autoComplete="tel" />
        </FieldWrap>
        <FieldWrap label="Data de nascimento">
          <Input name="birth_date" type="date" defaultValue={client?.birth_date ?? ""} />
        </FieldWrap>
        <FieldWrap label="Data de cadastro">
          <Input name="joined_at" type="date" defaultValue={client?.joined_at ?? todayISO()} required />
        </FieldWrap>
        <FieldWrap label="Status">
          <Select name="status" defaultValue={client?.status ?? "ativo"} options={[{ value: "ativo", label: "Ativa" }, { value: "inativo", label: "Inativa / arquivada" }]} />
        </FieldWrap>
      </FormGrid>
      <div className="hairline" />
      <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">Preferências</p>
      <FormGrid>
        <FieldWrap label="Efeito preferido">
          <Select name="preferred_effect" placeholder="Nenhum" defaultValue={client?.preferred_effect ?? ""} options={EFFECT_OPTIONS.map((o) => ({ value: o, label: o }))} />
        </FieldWrap>
        <FieldWrap label="Mapeamento preferido">
          <Select name="preferred_mapping" placeholder="Nenhum" defaultValue={client?.preferred_mapping ?? ""} options={MAPPING_OPTIONS.map((o) => ({ value: o, label: o }))} />
        </FieldWrap>
      </FormGrid>
      <FieldWrap label="Observações">
        <Textarea name="notes" defaultValue={client?.notes ?? ""} placeholder="Alergias, preferências, cuidados especiais…" />
      </FieldWrap>
      <FormError error={error} />
      <div className="flex justify-end gap-2 pt-1">
        <SubmitButton pending={pending} label={client ? "Salvar alterações" : "Cadastrar cliente"} />
      </div>
    </form>
  );
}
