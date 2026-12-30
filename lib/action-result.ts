/** Chamada segura de Server Actions no cliente.
 *  Uma exceção lançada dentro de uma React Transition (aba aberta antes de um deploy,
 *  action id antiga, queda de rede, erro 500) substitui a tela inteira pelo erro global
 *  do Next.js. Aqui ela é convertida em uma mensagem em pt-BR exibida no formulário. */
import type { ActionResult } from "@/app/actions";

const STALE = /server action|action.*(?:not found|não encontrad)|failed to find|stale|failed to fetch|networkerror|load failed|fetch failed|404|500/i;

export async function safeAction<T>(action: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await action();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error ?? "");
    console.error("[ação] falha na comunicação com o servidor", error);
    if (STALE.test(message)) {
      return { ok: false, error: "O sistema foi atualizado ou a conexão falhou. Recarregue a página e tente novamente." };
    }
    return { ok: false, error: "Não foi possível concluir a operação. Recarregue a página e tente novamente." };
  }
}
