/** Aritmética monetária exata: converte NUMERIC (string) -> centavos inteiros -> string. */
export function toCents(value: string | number | null | undefined): number {
  if (value === null || value === undefined || value === "") return 0;
  const s = String(value).trim().replace(/\s/g, "");
  // Aceita tanto "100.00" quanto "100,00" e "1.234,56" (entrada do usuário).
  const normalized = s.includes(",")
    ? s.replace(/\./g, "").replace(",", ".")
    : s;
  const n = Number(normalized);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100);
}

export function fromCents(cents: number): string {
  const neg = cents < 0;
  const abs = Math.abs(Math.round(cents));
  const reais = Math.floor(abs / 100);
  const dec = String(abs % 100).padStart(2, "0");
  return `${neg ? "-" : ""}${reais}.${dec}`;
}

export function add(...values: (string | number | null | undefined)[]): string {
  return fromCents(values.reduce<number>((acc, v) => acc + toCents(v), 0));
}

export function sub(a: string | number | null | undefined, b: string | number | null | undefined): string {
  return fromCents(toCents(a) - toCents(b));
}

export function sum(values: (string | number | null | undefined)[]): number /* cents */ {
  return values.reduce<number>((acc, v) => acc + toCents(v), 0);
}

/** percentual em centésimos (ex.: "50.00" = 50%) aplicado a um valor */
export function percentage(value: string | number, pct: string | number): string {
  // pct é decimal (50.00 = 50%); usa inteiros para evitar float
  const pctScaled = Math.round(Number(String(pct).replace(",", ".")) * 100); // 50.00 -> 5000 (centésimos de %)
  return fromCents(Math.round((toCents(value) * pctScaled) / 10000));
}

export function formatBRL(value: string | number | null | undefined): string {
  const cents = toCents(value);
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
}

export function formatCompactBRL(value: string | number | null | undefined): string {
  return formatBRL(value).replace(/,00$/, "");
}

/** Valor monetário para exibição em campos de formulário (ponto -> vírgula).
 *  Aceita tanto string (modo local) quanto número (PostgREST), sem alterar
 *  o que a usuária está digitando. */
export function decimalText(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  const text = typeof value === "number" ? value.toFixed(2) : String(value);
  // Se já usa vírgula decimal, preserva inclusive separador de milhar com ponto.
  return text.includes(",") ? text : text.replace(".", ",");
}

/** Valida e normaliza entrada do usuário para NUMERIC(12,2). */
export function parseMoneyInput(raw: unknown): string | null {
  if (raw === null || raw === undefined || raw === "") return "0.00";
  const s = String(raw).trim();
  if (!/^\d{1,9}([.,]\d{1,2})?$/.test(s)) return null;
  const cents = toCents(s);
  if (cents < 0 || cents > 99999999999) return null;
  return fromCents(cents);
}
