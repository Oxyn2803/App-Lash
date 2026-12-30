export type SearchParams = Promise<Record<string, string | string[] | undefined>>;
export function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}
export async function readParams(sp: SearchParams) {
  const p = await sp;
  return {
    periodo: first(p.periodo) ?? "mes",
    de: first(p.de), ate: first(p.ate),
    view: first(p.view) ?? "semana",
    data: first(p.data),
    q: first(p.q) ?? "",
    status: first(p.status) ?? "todos",
    tipo: first(p.tipo) ?? "todos",
    atendimento: first(p.atendimento) ?? "todos",
    janela: first(p.janela) ?? "todos",
  };
}
