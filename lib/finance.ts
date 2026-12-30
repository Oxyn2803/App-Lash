/** Cálculos financeiros puros, compartilhados entre servidor e interface. */
import { fromCents, percentage, toCents } from "@/lib/money";
import type { Appointment } from "@/lib/types";

/** Resultado por atendimento: recebido - parte do estúdio - custos diretos do procedimento. */
export function appointmentResult(apt: Appointment): string {
  const received = apt.is_courtesy ? 0 : toCents(apt.paid_amount ?? apt.price);
  const studio = toCents(apt.studio_share ?? "0.00");
  const direct = toCents(apt.direct_cost ?? "0.00");
  return fromCents(received - studio - direct);
}

/** Parte do estúdio: percentual configurável sobre o valor bruto do atendimento no estúdio.
 *  Cortesias não geram receita e, portanto, não geram participação do estúdio. */
export function studioShareFor(
  apt: Pick<Appointment, "location" | "price"> & { is_courtesy?: boolean },
  studioPercentage: string,
): string {
  if (apt.is_courtesy || apt.location !== "estudio") return "0.00";
  return percentage(apt.price, studioPercentage);
}
