import { test } from "node:test";
import assert from "node:assert/strict";
import { safeAction } from "@/lib/action-result";

test("safeAction repassa o resultado normal da action", async () => {
  const result = await safeAction(async () => ({ ok: true, data: "gravado" }));
  assert.deepEqual(result, { ok: true, data: "gravado" });
});

test("safeAction converte exceção de action antiga/deploy em mensagem em português", async () => {
  const original = console.error;
  console.error = () => {};
  try {
    const result = await safeAction(async () => { throw new Error("Failed to find Server Action \"x\". This request might be outdated."); });
    assert.equal(result.ok, false);
    assert.match(result.ok === false ? result.error : "", /Recarregue a página/);
    const rede = await safeAction(async () => { throw new Error("Failed to fetch"); });
    assert.match(rede.ok === false ? rede.error : "", /conexão falhou/);
    const generica = await safeAction(async () => { throw new Error("algo inesperado"); });
    assert.match(generica.ok === false ? generica.error : "", /Não foi possível concluir/);
  } finally { console.error = original; }
});
