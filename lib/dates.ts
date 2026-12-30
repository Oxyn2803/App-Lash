import { format, parseISO, addDays, startOfWeek, endOfWeek, startOfMonth, endOfMonth, differenceInCalendarDays } from "date-fns";
import { ptBR } from "date-fns/locale";

export const TZ = "America/Sao_Paulo";

export function todayISO(): string {
  // Data civil no fuso do negócio, independente do fuso do servidor.
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export function nowISO(): string { return new Date().toISOString(); }

export function isoDate(d: Date): string { return format(d, "yyyy-MM-dd"); }
export function parseDate(iso: string): Date { return new Date(`${iso}T12:00:00`); }
export function fmtDate(iso: string, pattern = "dd/MM/yyyy"): string {
  try { return format(parseISO(iso), pattern, { locale: ptBR }); } catch { return iso; }
}
export function fmtLongDate(iso: string): string { return fmtDate(iso, "EEEE, d 'de' MMMM"); }
export function monthLabel(iso: string): string { return fmtDate(iso, "MMMM 'de' yyyy"); }
export function daysSince(iso: string | null, base = todayISO()): number | null {
  if (!iso) return null;
  return differenceInCalendarDays(parseDate(base), parseDate(iso));
}
export function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
export function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}
export function addMinutesToTime(time: string, minutes: number): string {
  return minutesToTime(timeToMinutes(time) + minutes);
}
export function weekRange(iso: string): [string, string] {
  const d = parseDate(iso);
  return [isoDate(startOfWeek(d, { weekStartsOn: 1 })), isoDate(endOfWeek(d, { weekStartsOn: 1 }))];
}
export function monthRange(iso: string): [string, string] {
  const d = parseDate(iso);
  return [isoDate(startOfMonth(d)), isoDate(endOfMonth(d))];
}
export function shiftDate(iso: string, days: number): string { return isoDate(addDays(parseDate(iso), days)); }
export { format, parseISO, differenceInCalendarDays, addDays };
