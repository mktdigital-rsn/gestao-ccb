export function queueQuery(input: { page: number; size?: number; view: string; amount: string; date: string; kyc: string; period: string; score: string; search: string; sla: string | null; status: string | null }) {
  const { page, size = 25, view, amount, date, kyc, period, score, search, sla, status } = input;
  const params = new URLSearchParams({ page: String(page - 1), size: String(size), amount, score, kyc, period, date, search });
  if (status) params.set("status", status);
  if (sla) params.set("sla", sla);
  if (!status && !sla) params.set("view", view);
  return params.toString();
}
