"use client";
import { useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { saveTransactionAction } from "@/app/actions";
import { todayISO, fmtDate } from "@/lib/dates";
import { EXPENSE_CATEGORIES, LOCATION_LABEL, PAYMENT_LABEL, type Appointment, type Transaction } from "@/lib/types";
import { decimalText } from "@/lib/money";
import { FormDialog } from "./form-dialog";
import { FieldWrap, FormGrid, Input, Select, Textarea } from "./fields";
import { FormError, SubmitButton, useActionForm } from "./use-action-form";

export function TransactionForm({ appointments, transaction, defaultType }: {
  appointments: Appointment[]; transaction?: Transaction; defaultType?: "receita" | "despesa";
}) {
  const editing = Boolean(transaction);
  return (
    <FormDialog
      title={editing ? "Editar lançamento" : "Novo lançamento"}
      description="Receitas e despesas com categorias e custos diretos separados."
      triggerLabel={editing ? "Editar" : "Novo lançamento"}
      triggerIcon={editing ? Pencil : Plus}
      triggerVariant={editing ? "outline" : "primary"}
      wide
    >
      {(close) => <TransactionFields appointments={appointments} transaction={transaction} defaultType={defaultType} close={close} />}
    </FormDialog>
  );
}

export function TransactionFields({ appointments, transaction, defaultType, close }: {
  appointments: Appointment[]; transaction?: Transaction; defaultType?: "receita" | "despesa"; close?: () => void;
}) {
  const { pending, error, submit } = useActionForm({ successMessage: transaction ? "Lançamento atualizado." : "Lançamento registrado.", onSuccess: close });
  const [type, setType] = useState<"receita" | "despesa">(transaction?.type ?? defaultType ?? "despesa");
  const [scope, setScope] = useState<"direto" | "geral">(transaction?.cost_scope ?? "geral");
  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      submit(() => saveTransactionAction({
        type, category: f.get("category"), description: f.get("description"),
        amount: f.get("amount"), date: f.get("date"), payment_method: f.get("payment_method") || null,
        location: f.get("location") || null, cost_scope: type === "despesa" ? scope : null,
        appointment_id: scope === "direto" && type === "despesa" ? f.get("appointment_id") : null,
        notes: f.get("notes"),
      }, transaction?.id));
    }} className="space-y-4">
      <div className="grid grid-cols-2 gap-2 rounded-xl bg-[var(--surface-2)] p-1">
        {(["receita", "despesa"] as const).map((t) => (
          <button type="button" key={t} onClick={() => setType(t)} className={`btn btn-sm ${type === t ? "btn-primary" : "btn-ghost"}`}>
            {t === "receita" ? "Receita" : "Despesa"}
          </button>
        ))}
      </div>
      <FieldWrap label="Descrição *">
        <Input name="description" defaultValue={transaction?.description} placeholder={type === "receita" ? "Ex.: Aplicação avulsa" : "Ex.: Cola premium"} required maxLength={160} />
      </FieldWrap>
      <FormGrid>
        <FieldWrap label="Valor (R$) *">
          <Input name="amount" inputMode="decimal" defaultValue={decimalText(transaction?.amount)} placeholder="0,00" required />
        </FieldWrap>
        <FieldWrap label="Data *">
          <Input name="date" type="date" defaultValue={transaction?.date ?? todayISO()} required />
        </FieldWrap>
        <FieldWrap label="Categoria *">
          <Select name="category" defaultValue={transaction?.category ?? (type === "despesa" ? "Cola" : "Atendimento")} options={
            (type === "despesa" ? EXPENSE_CATEGORIES.filter((c) => c !== "Parte do estúdio") : ["Atendimento", "Venda", "Outros"])
              .map((c) => ({ value: c, label: c }))
          } />
        </FieldWrap>
        <FieldWrap label="Forma de pagamento">
          <Select name="payment_method" placeholder="Não informado" defaultValue={transaction?.payment_method ?? ""} options={Object.entries(PAYMENT_LABEL).map(([value, label]) => ({ value, label }))} />
        </FieldWrap>
        <FieldWrap label="Local (quando aplicável)">
          <Select name="location" placeholder="Não informado" defaultValue={transaction?.location ?? ""} options={Object.entries(LOCATION_LABEL).map(([value, label]) => ({ value, label }))} />
        </FieldWrap>
      </FormGrid>
      {type === "despesa" && (
        <div className="rounded-xl border border-[var(--border)] p-4 space-y-3">
          <FieldWrap label="Classificação da despesa" hint="Custos diretos pertencem a um procedimento; despesas gerais não são descontadas por atendimento.">
            <Select value={scope} onChange={(e) => setScope(e.target.value as "direto" | "geral")}
              options={[{ value: "geral", label: "Despesa geral" }, { value: "direto", label: "Custo direto do procedimento" }]} />
          </FieldWrap>
          {scope === "direto" && (
            <FieldWrap label="Atendimento vinculado *">
              <Select name="appointment_id" placeholder="Selecione o atendimento" defaultValue={transaction?.appointment_id ?? ""} required
                options={appointments.map((a) => ({ value: a.id, label: `${fmtDate(a.date)} · ${a.start_time} · ${a.service_name}` }))} />
            </FieldWrap>
          )}
        </div>
      )}
      <FieldWrap label="Observações">
        <Textarea name="notes" defaultValue={transaction?.notes ?? ""} placeholder="Opcional" />
      </FieldWrap>
      <FormError error={error} />
      <div className="flex justify-end"><SubmitButton pending={pending} label={transaction ? "Salvar alterações" : "Registrar lançamento"} /></div>
    </form>
  );
}
