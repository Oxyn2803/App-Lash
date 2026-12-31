import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeRow, normalizeRows } from "@/lib/db/normalize";
import { decimalText } from "@/lib/money";

// PostgREST devolve NUMERIC como número JSON; o domínio exige string de 2 casas.
test("normalização converte colunas NUMERIC do PostgREST em strings de 2 casas", () => {
  const [service] = normalizeRows("services", [
    { price: 80, maintenance_price: 40 },
    { price: 110, maintenance_price: null },
  ] as never);
  assert.equal(service.price, "80.00");
  assert.equal(service.maintenance_price, "40.00");
  const [other] = normalizeRows("services", [{ price: 110, maintenance_price: null }] as never);
  assert.equal(other.price, "110.00");
  assert.equal(other.maintenance_price, null);
});

test("normalização cobre configurações, agendamentos e lançamentos sem apagar campos", () => {
  const settings = normalizeRow("business_settings", { studio_percentage: 50, referral_reward_value: 0, business_name: "DUDA LASH DESIGNER" } as never);
  assert.equal(settings.studio_percentage, "50.00");
  assert.equal(settings.referral_reward_value, "0.00");
  assert.equal(settings.business_name, "DUDA LASH DESIGNER");
  const appointment = normalizeRow("appointments", { price: 90, paid_amount: null, direct_cost: 0, studio_share: 45 } as never);
  assert.deepEqual([appointment.price, appointment.paid_amount, appointment.direct_cost, appointment.studio_share], ["90.00", null, "0.00", "45.00"]);
  const transaction = normalizeRow("transactions", { amount: 120 } as never);
  assert.equal(transaction.amount, "120.00");
  const client = normalizeRow("clients", { full_name: "Maria Eduarda" } as never);
  assert.equal(client.full_name, "Maria Eduarda");
});

test("decimalText aceita número, string, nulo e digitação parcial", () => {
  assert.equal(decimalText(80), "80,00");
  assert.equal(decimalText("80.00"), "80,00");
  assert.equal(decimalText(null), "");
  assert.equal(decimalText(undefined), "");
  assert.equal(decimalText("1,"), "1,");
  assert.equal(decimalText("1.234,56"), "1.234,56");
});
