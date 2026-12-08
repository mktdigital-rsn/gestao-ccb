import "server-only";

import { fetchUpstream } from "@/lib/upstream";
import type { CcbReceivable } from "@/lib/ccb-receivables";
import { cookies } from "next/headers";
import { apiBaseUrl, getCartaCreditoSolicitacao } from "@/lib/server-api";

// Public provider contract: https://ccb-panel.vercel.app/docs/openapi.yaml
export type ProviderCcb = {
  id: string;
  cedulaNumber?: string;
  status: string;
  externalRef?: string | null;
  emitente?: { nome?: string; cpf?: string; email?: string };
  paymentReference?: string | null;
  disbursedAt?: string | null;
  rejectionReason?: string | null;
  createdAt?: string;
  updatedAt?: string;
};
export type ProviderCcbEvent = { id: string; type: string; actor: string; createdAt: string; data?: Record<string, unknown> };

export class CcbApiError extends Error {
  constructor(public status: number, public providerStatus?: number) {
    super(status === 401 ? "Sua sessão expirou. Entre novamente."
      : status === 403 ? "Sua conta não tem permissão para consultar CCBs."
      : status === 409 ? "A integração CCB não está habilitada ou está sem a chave de API no servidor."
      : status === 404 ? "A API não encontrou esta consulta de CCB."
      : providerStatus ? `O provedor CCB recusou a consulta (HTTP ${providerStatus}).`
      : status === 504 ? "O servidor de CCB demorou para responder. Tente novamente."
      : `Não foi possível consultar a API de CCB (HTTP ${status}).`);
  }
}

async function request<T>(path: string): Promise<T> {
  const token = (await cookies()).get("user-jwt")?.value;
  if (!token) throw new CcbApiError(401);
  let response: Response;
  try {
    response = await fetchUpstream(`${apiBaseUrl}/api/admin/carta-credito/ccb${path}`, {
      headers: { Cookie: `user-jwt=${token}`, Accept: "application/json" },
      signal: AbortSignal.timeout(30_000),
    });
  } catch (error) {
    throw new CcbApiError(error instanceof Error && error.name === "TimeoutError" ? 504 : 502);
  }
  // Spring's provider proxy can return the provider body as a serialized JSON string.
  let payload: unknown;
  try {
    payload = await response.json();
    if (typeof payload === "string") payload = JSON.parse(payload);
  } catch {
    if (response.ok) throw new CcbApiError(502);
  }
  if (!response.ok) {
    const providerStatus = payload && typeof payload === "object" && "providerStatus" in payload && typeof payload.providerStatus === "number" ? payload.providerStatus : undefined;
    console.error("[ccb] upstream failure", { status: response.status, providerStatus });
    throw new CcbApiError(response.status, providerStatus);
  }
  return payload as T;
}
export async function listProviderCcbs({ status, cursor }: { status?: string; cursor?: string }) {
  const query = new URLSearchParams({ limit: "20" });
  if (status) query.set("status", status);
  if (cursor) query.set("cursor", cursor);
  const page = await request<{ data: ProviderCcb[]; nextCursor: string | null }>(`?${query}`);
  if (!page || !Array.isArray(page.data)) throw new CcbApiError(502);
  return page;
}
export function getProviderCcb(id: string) { return request<ProviderCcb>(`/${encodeURIComponent(id)}`); }
export function getProviderCcbEvents(id: string) { return request<ProviderCcbEvent[]>(`/${encodeURIComponent(id)}/events`); }

export function toCcbReceivable(item: ProviderCcb): CcbReceivable {
  return {
    id: item.id, ccbNumber: item.cedulaNumber || item.id,
    proposalId: item.externalRef || "—", customerName: item.emitente?.nome || "—",
    taxNumber: item.emitente?.cpf || "—", product: "Não informado",
    approvedAmount: 0, disbursedAt: (item.disbursedAt || item.createdAt || "").slice(0, 10),
    status: "active", providerStatus: item.status, financialDataAvailable: false,
    installments: [],
  };
}

export async function enrichCcbCreditAmount(receivable: CcbReceivable): Promise<CcbReceivable> {
  const proposalId = /^carta-credito-(\d+)$/.exec(receivable.proposalId)?.[1];
  if (!proposalId) return receivable;

  const proposal = await getCartaCreditoSolicitacao(proposalId, { signal: AbortSignal.timeout(5000) }).catch(() => null);
  if (proposal?.ccbId !== receivable.id) return receivable;
  const linked = { ...receivable, confirmedProposalId: proposalId };
  if (receivable.providerStatus !== "DISBURSED" || proposal.amount == null) return linked;
  const amount = Number(proposal.amount);
  return Number.isFinite(amount) && amount > 0 ? { ...linked, disbursedCreditAmount: amount } : linked;
}

export async function getCcbReceivables() {
  const items: ProviderCcb[] = [];
  const cursors = new Set<string>();
  let cursor: string | undefined;
  do {
    const page = await listProviderCcbs({ cursor });
    items.push(...page.data);
    cursor = page.nextCursor || undefined;
    if (cursor && cursors.has(cursor)) throw new CcbApiError(502);
    if (cursor) cursors.add(cursor);
  } while (cursor);
  const result: CcbReceivable[] = [];
  for (let index = 0; index < items.length; index += 8) {
    result.push(...await Promise.all(items.slice(index, index + 8).map((item) => enrichCcbCreditAmount(toCcbReceivable(item)))));
  }
  return result;
}
