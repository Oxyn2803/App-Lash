"use client";
import { UserRoundPlus } from "lucide-react";
import { saveReferralAction } from "@/app/actions";
import { todayISO } from "@/lib/dates";
import type { Client } from "@/lib/types";
import { FormDialog } from "./form-dialog";
import { FieldWrap, Input, Select, Textarea } from "./fields";
import { FormError, SubmitButton, useActionForm } from "./use-action-form";

export function ReferralForm({ clients }: { clients: Client[] }) {
  return (
    <FormDialog title="Nova indicação" description="A indicação só se torna válida após a nova cliente concluir e pagar uma aplicação."
      triggerLabel="Registrar indicação" triggerIcon={UserRoundPlus}>
      {(close) => <ReferralFields clients={clients} close={close} />}
    </FormDialog>
  );
}

function ReferralFields({ clients, close }: { clients: Client[]; close: () => void }) {
  const { pending, error, submit } = useActionForm({ successMessage: "Indicação registrada.", onSuccess: close });
  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      submit(() => saveReferralAction({
        referrer_client_id: f.get("referrer_client_id"), referred_client_id: f.get("referred_client_id"),
        date: f.get("date"), notes: f.get("notes"),
      }));
    }} className="space-y-4">
      <FieldWrap label="Cliente que indicou *">
        <Select name="referrer_client_id" placeholder="Selecione" required options={clients.filter((c) => c.status === "ativo").map((c) => ({ value: c.id, label: c.full_name }))} />
      </FieldWrap>
      <FieldWrap label="Nova cliente indicada *">
        <Select name="referred_client_id" placeholder="Selecione" required options={clients.map((c) => ({ value: c.id, label: c.full_name }))} />
      </FieldWrap>
      <FieldWrap label="Data">
        <Input name="date" type="date" defaultValue={todayISO()} required />
      </FieldWrap>
      <FieldWrap label="Observações">
        <Textarea name="notes" placeholder="Opcional" />
      </FieldWrap>
      <FormError error={error} />
      <div className="flex justify-end"><SubmitButton pending={pending} label="Registrar indicação" /></div>
    </form>
  );
}
