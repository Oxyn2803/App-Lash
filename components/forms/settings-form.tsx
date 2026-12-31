"use client";
import { useState } from "react";
import { saveSettingsAction } from "@/app/actions";
import type { BusinessSettings } from "@/lib/types";
import { decimalText } from "@/lib/money";
import { FieldWrap, FormGrid, Input, Select, Textarea } from "./fields";
import { FormError, SubmitButton, useActionForm } from "./use-action-form";
import { Switch } from "@/components/ui/switch";
import { applyTheme } from "@/components/theme-toggle";

export function SettingsForm({ settings }: { settings: BusinessSettings }) {
  const { pending, error, submit } = useActionForm({ successMessage: "Configurações salvas." });
  const [loyalty, setLoyalty] = useState(settings.loyalty_enabled);
  const [referral, setReferral] = useState(settings.referral_reward_enabled);
  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      const theme = f.get("theme_preference") as "claro" | "escuro" | "sistema";
      applyTheme(theme);
      submit(() => saveSettingsAction({
        professional_name: f.get("professional_name"), business_name: f.get("business_name"),
        whatsapp: f.get("whatsapp"), studio_percentage: f.get("studio_percentage"),
        return_min_days: Number(f.get("return_min_days")), return_max_days: Number(f.get("return_max_days")),
        loyalty_enabled: loyalty, loyalty_threshold: Number(f.get("loyalty_threshold")),
        referral_reward_enabled: referral, referral_reward_type: f.get("referral_reward_type"),
        referral_reward_value: f.get("referral_reward_value"), referral_reward_description: f.get("referral_reward_description"),
        maintenance_message: f.get("maintenance_message"), theme_preference: theme,
      }));
    }} className="space-y-6">
      <SettingsSection title="Identidade" description="Dados da profissional e do negócio.">
        <FormGrid>
          <FieldWrap label="Nome da profissional"><Input name="professional_name" defaultValue={settings.professional_name} required /></FieldWrap>
          <FieldWrap label="Nome do negócio"><Input name="business_name" defaultValue={settings.business_name} required /></FieldWrap>
          <FieldWrap label="WhatsApp"><Input name="whatsapp" type="tel" inputMode="tel" defaultValue={settings.whatsapp ?? ""} placeholder="(19) 99999-9999" /></FieldWrap>
          <FieldWrap label="Tema preferido">
            <Select name="theme_preference" defaultValue={settings.theme_preference} options={[
              { value: "claro", label: "Claro" }, { value: "escuro", label: "Escuro" }, { value: "sistema", label: "Seguir o sistema" },
            ]} />
          </FieldWrap>
        </FormGrid>
      </SettingsSection>

      <SettingsSection title="Financeiro" description="A parte do estúdio é aplicada somente a atendimentos no estúdio.">
        <FormGrid>
          <FieldWrap label="Percentual do estúdio (%)" hint="Ex.: 50,00 = metade do valor bruto do atendimento.">
            <Input name="studio_percentage" inputMode="decimal" defaultValue={decimalText(Number(settings.studio_percentage).toFixed(2))} required />
          </FieldWrap>
        </FormGrid>
      </SettingsSection>

      <SettingsSection title="Acompanhamento de manutenção" description="Janela configurável para identificar clientes que podem precisar de manutenção.">
        <FormGrid>
          <FieldWrap label="A partir de (dias)"><Input name="return_min_days" type="number" min={1} max={365} defaultValue={settings.return_min_days} required /></FieldWrap>
          <FieldWrap label="Até (dias)"><Input name="return_max_days" type="number" min={1} max={365} defaultValue={settings.return_max_days} required /></FieldWrap>
        </FormGrid>
        <FieldWrap label="Mensagem pronta (editável)" hint="Variáveis: {nome}, {dias}, {tecnica} e {valor}. Nenhuma mensagem é enviada automaticamente.">
          <Textarea name="maintenance_message" defaultValue={settings.maintenance_message} required />
        </FieldWrap>
      </SettingsSection>

      <SettingsSection title="Fidelidade" description="Somente aplicações pagas contam. Manutenções e cortesias não contam.">
        <div className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-4 py-3">
          <div><p className="text-sm font-medium">Programa ativo</p><p className="text-xs text-[var(--muted)]">Registra créditos e resgates</p></div>
          <Switch checked={loyalty} onCheckedChange={setLoyalty} />
        </div>
        <FieldWrap label="Aplicações pagas por aplicação gratuita">
          <Input name="loyalty_threshold" type="number" min={1} max={100} defaultValue={settings.loyalty_threshold} required />
        </FieldWrap>
      </SettingsSection>

      <SettingsSection title="Benefícios de indicação" description="Nenhum desconto ou crédito é presumido: configure explicitamente.">
        <div className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-4 py-3">
          <div><p className="text-sm font-medium">Benefício ativo</p><p className="text-xs text-[var(--muted)]">Aplicado quando a indicação se torna válida</p></div>
          <Switch checked={referral} onCheckedChange={setReferral} />
        </div>
        <FormGrid>
          <FieldWrap label="Tipo de benefício">
            <Select name="referral_reward_type" defaultValue={settings.referral_reward_type} options={[
              { value: "nenhum", label: "Nenhum" }, { value: "desconto", label: "Desconto" },
              { value: "credito", label: "Crédito" }, { value: "outro", label: "Outro" },
            ]} />
          </FieldWrap>
          <FieldWrap label="Valor do benefício (R$)"><Input name="referral_reward_value" inputMode="decimal" defaultValue={decimalText(settings.referral_reward_value)} /></FieldWrap>
        </FormGrid>
        <FieldWrap label="Descrição do benefício">
          <Textarea name="referral_reward_description" defaultValue={settings.referral_reward_description ?? ""} placeholder="Ex.: R$ 20 de desconto na próxima manutenção" />
        </FieldWrap>
      </SettingsSection>

      <FormError error={error} />
      <div className="flex justify-end pb-4"><SubmitButton pending={pending} label="Salvar configurações" /></div>
    </form>
  );
}

function SettingsSection({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="card p-5 space-y-4">
      <div><h2 className="font-display text-lg">{title}</h2>{description && <p className="text-xs text-[var(--muted)]">{description}</p>}</div>
      {children}
    </section>
  );
}
