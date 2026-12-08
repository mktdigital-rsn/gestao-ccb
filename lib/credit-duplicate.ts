import type { CartaCreditoLike } from "@/lib/credit-proposals";

const terminal = new Set(["RECUSADA", "RECUSADO", "PAGO", "PAGA", "CANCELADA"]);

/** Indicador local: a API de originação ainda precisa impedir a duplicação antes de gravar. */
export function findActiveDuplicate(current: CartaCreditoLike, proposals: CartaCreditoLike[], now = new Date()) {
  const document = current.taxNumber?.replace(/\D/g, "");
  const created = current.createdAt ? new Date(current.createdAt) : null;
  if (!document || !created || Number.isNaN(created.getTime())) return null;
  const cutoff = Math.min(now.getTime(), created.getTime()) - 30 * 86_400_000;
  return proposals.find((other) => {
    const date = other.createdAt ? new Date(other.createdAt) : null;
    return String(other.id) !== String(current.id)
      && other.taxNumber?.replace(/\D/g, "") === document
      && !terminal.has(String(other.status ?? "").toUpperCase())
      && date && !Number.isNaN(date.getTime())
      && date.getTime() >= cutoff && date.getTime() <= created.getTime();
  }) ?? null;
}

/** Proposta mais recente do mesmo CPF/CNPJ nos 30 dias seguintes (link reverso do indicador de duplicata). */
export function findNewerReapplication(current: CartaCreditoLike, proposals: CartaCreditoLike[], now = new Date()) {
  const document = current.taxNumber?.replace(/\D/g, "");
  const created = current.createdAt ? new Date(current.createdAt) : null;
  if (!document || !created || Number.isNaN(created.getTime())) return null;
  const windowEnd = Math.min(now.getTime(), created.getTime() + 30 * 86_400_000);
  let newest: CartaCreditoLike | null = null;
  let newestAt = 0;
  for (const other of proposals) {
    const date = other.createdAt ? new Date(other.createdAt) : null;
    if (
      String(other.id) === String(current.id)
      || other.taxNumber?.replace(/\D/g, "") !== document
      || terminal.has(String(other.status ?? "").toUpperCase())
      || !date
      || Number.isNaN(date.getTime())
      || date.getTime() <= created.getTime()
      || date.getTime() > windowEnd
    ) {
      continue;
    }
    if (date.getTime() >= newestAt) {
      newest = other;
      newestAt = date.getTime();
    }
  }
  return newest;
}
