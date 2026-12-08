import "server-only";

import { fetchUpstream } from "@/lib/upstream";

import { cookies } from "next/headers";

export type AdminUserListItem = {
  id: number;
  createdAt: string;
  name: string;
  taxNumber: string;
  email: string;
  status: string;
  statusColor: string;
  paymentStatus: string;
  updatedAt?: string | null;
  approvedAt?: string | null;
  activatedAt?: string | null;
  statusUpdatedAt?: string | null;
  balanceCacheDateTime?: string | null;
  bancoLiquidante?: string | null;
  bankLiquidante?: string | null;
  bank?: string | null;
  bankProvider?: string | null;
  bank_liquidante?: string | null;
  banco_liquidante?: string | null;
};
export type AdminUserList = { items: AdminUserListItem[]; page: number; pageSize: number; hasNextPage: boolean };
export type AdminUserProfile = {
  id: number;
  companyWebsite?: string | null;
  name: string;
  email: string;
  taxNumber: string;
  kind: string;
  maritalStatus?: string | null;
  marital_status?: string | null;
  status: string;
  statusColor: string;
  blocked: boolean;
  createdAt: string | null;
  updatedAt?: string | null;
  phoneNumber: string | null;
  birthDate: string | null;
  rg?: string | null;
  rg_number?: string | null;
  nomeMae?: string | null;
  nomePai?: string | null;
  mother_name?: string | null;
  father_name?: string | null;
  monthlyIncome: string | null;
  bank: string | null;
  bankProvider: string | null;
  bancoLiquidante: string | null;
  accountBranch: string | null;
  accountNumber: string | null;
  accountDigit: string | null;
  balanceCache?: number | null;
  balanceCacheDateTime?: string | null;
  account_request_key?: string | null;
  terms_ip?: string | null;
  terms_lat?: string | number | null;
  terms_lon?: string | number | null;
  address: string;
  street?: string | null;
  streetNumber?: string | null;
  streetComplement?: string | null;
  neighborhood?: string | null;
  city: string | null;
  state: string | null;
  zipCode: string | null;
  plan: string | null;
  paymentStatus: string;
  monthlyFeeExempt: boolean;
  hasRegisteredDevice: boolean;
  deviceName: string | null;
  selfieUrl: string | null;
  canEdit: boolean;
  isAdmin: boolean;
  kyc:
    | {
        taxIdStatus: string;
        currentlySanctioned: boolean;
        previouslySanctioned: boolean;
        sanctionsCount: number;
        consultations?: Array<{ label: string; status: string; note?: string | null; tone?: "green" | "amber" | "blue" | "red" | "purple" | "slate" }>;
      }
    | null;
  documents: Array<{ id: number; name: string; status: string; fileUrl: string | null; downloadUrl: string | null }>;
  representatives: Array<{
    id: number;
    createdAt: string | null;
    updatedAt: string | null;
    nome: string;
    nomeMae: string;
    taxNumber: string | null;
    email: string | null;
    telefone: string | null;
    cep: string | null;
    documentIssuanceDate: string | null;
    documentExpirationDate: string | null;
    ownershipPercentage: number | null;
    ultimateBeneficialOwner: boolean | null;
    documentos: Array<{ id: number; formattedDocumentName: string; status: string; fileUrl: string | null; downloadUrl: string | null }>;
  }>;
  clientCommission: string;
  commissionRepresentatives: SplitReceiver[];
  supplierCost?: string | null;
  treasuryAccount?: TreasuryAccount | null;
};

/** Recebedor do split payments. Os campos opcionais ainda não vêm do backend (card 104). */
export type SplitReceiver = {
  id: number;
  name: string;
  percentage: number;
  receiverUserId?: number | null;
  taxNumber?: string | null;
  email?: string | null;
  bankName?: string | null;
  accountBranch?: string | null;
  accountNumber?: string | null;
  accountDigit?: string | null;
  assumesChargeback?: boolean | null;
  /** Repasse por transferência entre contas do mesmo banco; ausente enquanto o backend não grava. */
  internalTransfer?: boolean | null;
};

export type TreasuryAccount = {
  name: string;
  taxNumber: string;
  bankName: string;
  accountBranch: string;
  accountNumber: string;
  accountDigit: string | null;
};

/** Conta encontrada pelo CPF/CNPJ para virar recebedor do split. */
export type CartaCreditoStatus = "PENDENTE" | "APROVADA" | "REPROVADA" | "CANCELADA";
export type CartaCreditoOrigem = "IB" | "PUBLICA" | "AGENTE" | "AGENTES" | "PARCEIRO" | "PARCEIROS";

export type CartaCreditoSolicitacao = {
  id: number;
  createdAt?: string | null;
  updatedAt?: string | null;
  userId?: number | null;
  amount: number | string;
  installments?: number | string | null;
  parcelas?: number | string | null;
  prazo?: number | string | null;
  prazoMeses?: number | string | null;
  months?: number | string | null;
  term?: number | string | null;
  origem?: CartaCreditoOrigem | string | null;
  status: CartaCreditoStatus | string;
  name?: string | null;
  taxNumber?: string | null;
  email?: string | null;
  phoneNumber?: string | null;
  userKind?: string | null;
  birthDate?: string | null;
  gender?: string | null;
  monthlyIncome?: number | string | null;
  motherName?: string | null;
  fatherName?: string | null;
  maritalStatus?: string | null;
  nationality?: string | null;
  rgNumber?: string | null;
  documentIssuanceDate?: string | null;
  documentIssuanceState?: string | null;
  documentIssuingOrgan?: string | null;
  cbo?: string | null;
  empresaTipo?: string | null;
  zipCode?: string | null;
  street?: string | null;
  streetNumber?: string | null;
  streetComplement?: string | null;
  neighborhood?: string | null;
  city?: string | null;
  state?: string | null;
  documentSnapshotJson?: string | null;
  representativesSnapshotJson?: string | null;
  selfieReference?: string | null;
  agentMetadataJson?: string | null;
  agent_metadata_json?: string | null;
  providerRequestJson?: string | null;
  providerResponseJson?: string | null;
  ccbId?: string | null;
  reviewedAt?: string | null;
  reviewedByUserId?: number | null;
  rejectionReason?: string | null;
};

const apiBaseUrl = (process.env.BANKWHITELABEL_SERVER_URL ?? "https://g8api.bskpay.com.br").replace(/\/+$/, "");

export async function getCartaCreditoStats(): Promise<{ total: number; pending: number; approved: number; rejected: number; cancelled: number; today: number; criticalSla: number; averageSla: number; totalRequested: number; totalApproved: number; top: CartaCreditoSolicitacao[] }> {
  const token = (await cookies()).get("user-jwt")?.value;
  const response = await fetchUpstream(`${apiBaseUrl}/api/admin/carta-credito/stats`, {
    headers: token ? { Cookie: `user-jwt=${token}` } : {},
  });
  if (!response.ok) throw new Error(`The carta credito stats API returned ${response.status}.`);
  return response.json();
}

export async function getCartaCreditoMonthlyCount(): Promise<number> {
  const token = (await cookies()).get("user-jwt")?.value;
  const response = await fetchUpstream(`${apiBaseUrl}/api/admin/carta-credito/search`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Cookie: `user-jwt=${token}` } : {}) },
    body: JSON.stringify({ page: "0", size: "1", period: "month", amount: "all", score: "all", kyc: "all", date: "", search: "" }),
  });
  if (!response.ok) throw new Error(`The carta credito search API returned ${response.status}.`);
  const { totalElements } = await response.json();
  if (typeof totalElements !== "number" || !Number.isSafeInteger(totalElements) || totalElements < 0) {
    throw new Error("The carta credito search API returned an invalid total.");
  }
  return totalElements;
}

export async function getCartaCreditoSolicitacoes({ hydrate = true, signal }: { hydrate?: boolean; signal?: AbortSignal } = {}) {
  const token = (await cookies()).get("user-jwt")?.value;
  const response = await fetchUpstream(`${apiBaseUrl}/api/admin/carta-credito`, {
    signal,
    headers: token ? { Cookie: `user-jwt=${token}` } : {},
  });
  if (!response.ok) throw new Error(`The carta credito admin API returned ${response.status}.`);

  const data = await response.json();
  const items = normalizeListPayload<CartaCreditoSolicitacao>(data);
  return hydrate ? hydrateCartaCreditoSummaries(items, token) : items;
}

export async function getCartaCreditoSolicitacao(id: string, { signal }: { signal?: AbortSignal } = {}) {
  const token = (await cookies()).get("user-jwt")?.value;
  const response = await fetchUpstream(`${apiBaseUrl}/api/admin/carta-credito/${encodeURIComponent(id)}`, {
    signal,
    headers: token ? { Cookie: `user-jwt=${token}` } : {},
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`The carta credito admin API returned ${response.status}.`);

  const data = await response.json();
  return normalizeSinglePayload<CartaCreditoSolicitacao>(data);
}

async function hydrateCartaCreditoSummaries(items: CartaCreditoSolicitacao[], token?: string) {
  if (!items.length) return items;

  const hydrated = await Promise.all(items.map(async (item) => {
    if (hasCartaCreditoIdentity(item) && hasCartaCreditoInstallments(item)) return item;
    const id = item.id ? String(item.id) : "";
    if (!id) return item;

    try {
      const response = await fetchUpstream(`${apiBaseUrl}/api/admin/carta-credito/${encodeURIComponent(id)}`, {
        headers: token ? { Cookie: `user-jwt=${token}` } : {},
      });
      if (!response.ok) return item;
      const detail = normalizeSinglePayload<CartaCreditoSolicitacao>(await response.json());
      const merged = { ...item, ...detail };
      return merged;
    } catch {
      return item;
    }
  }));

  return hydrated;
}

function hasCartaCreditoIdentity(item: CartaCreditoSolicitacao) {
  return Boolean(item.name && item.taxNumber && item.email);
}

function hasCartaCreditoInstallments(item: CartaCreditoSolicitacao) {
  return Boolean(item.installments ?? item.parcelas ?? item.prazo ?? item.prazoMeses ?? item.months ?? item.term ?? item.agentMetadataJson ?? item.agent_metadata_json ?? item.providerRequestJson ?? item.providerResponseJson);
}

export async function getUsers(searchParams: { query?: string; status?: string; sort?: string; page?: string; pageSize?: string; size?: string; limit?: string; startDate?: string; endDate?: string; liquidante?: string; banco?: string }) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams)) if (value) query.set(key, value);
  if (searchParams.liquidante) query.set("banco", searchParams.liquidante);
  query.delete("liquidante");
  const token = (await cookies()).get("user-jwt")?.value;
  const response = await fetchUpstream(`${apiBaseUrl}/api/admin/users?${query}`, { headers: token ? { Cookie: `user-jwt=${token}` } : {} });
  if (!response.ok) throw new Error(`The admin API returned ${response.status}.`);

  const data = (await response.json()) as AdminUserList;

  return data;
}

export async function getUser(userId: string) {
  const token = (await cookies()).get("user-jwt")?.value;
  const response = await fetchUpstream(`${apiBaseUrl}/api/admin/users/${encodeURIComponent(userId)}`, { headers: token ? { Cookie: `user-jwt=${token}` } : {} });
  if (!response.ok) throw new Error(`The admin API returned ${response.status}.`);

  const raw = await response.json();
  const user = normalizeUserProfile(raw);

  return user;
}

function normalizeUserProfile(raw: unknown): AdminUserProfile {
  const record = toRecord(raw);
  const source = toRecord(record.data ?? record.user ?? record.payload ?? record.item ?? record);
  const taxNumber = pickString(source, "taxNumber", "tax_number", "cpf", "cnpj") ?? "";
  const rgNumber = pickString(source, "rg_number", "rgNumber", "rg") ?? (taxNumber || null);
  const motherName = pickString(source, "mother_name", "motherName", "nomeMae") ?? null;
  const fatherName = pickString(source, "father_name", "fatherName", "nomePai") ?? null;
  const maritalStatus = pickString(source, "marital_status", "maritalStatus") ?? null;


  return {
    ...(source as Partial<AdminUserProfile>),
    id: pickNumber(source, "id") ?? 0,
    name: pickString(source, "name") ?? "",
    companyWebsite: pickString(source, "companyWebsite", "company_website") ?? null,
    email: pickString(source, "email") ?? "",
    taxNumber,
    kind: pickString(source, "kind") ?? "",
    maritalStatus,
    marital_status: maritalStatus,
    status: pickString(source, "status") ?? "",
    statusColor: pickString(source, "statusColor", "status_color") ?? "#64748b",
    blocked: pickBoolean(source, "blocked"),
    createdAt: pickString(source, "createdAt", "created_at"),
    updatedAt: pickString(source, "updatedAt", "updated_at"),
    phoneNumber: pickString(source, "phoneNumber", "phone_number"),
    birthDate: pickString(source, "birthDate", "birth_date"),
    rg: rgNumber,
    rg_number: rgNumber,
    nomeMae: motherName,
    nomePai: fatherName,
    mother_name: motherName,
    father_name: fatherName,
    monthlyIncome: pickString(source, "monthlyIncome", "monthly_income"),
    bank: pickString(source, "bank"),
    bankProvider: pickString(source, "bankProvider", "bank_provider"),
    bancoLiquidante: pickString(source, "bancoLiquidante", "banco_liquidante"),
    accountBranch: pickString(source, "accountBranch", "account_branch"),
    accountNumber: pickString(source, "accountNumber", "account_number"),
    accountDigit: pickString(source, "accountDigit", "account_digit"),
    balanceCache: pickNumber(source, "balanceCache", "balance_cache"),
    balanceCacheDateTime: pickString(source, "balanceCacheDateTime", "balance_cache_date_time"),
    account_request_key: pickString(source, "account_request_key", "accountRequestKey"),
    terms_ip: pickString(source, "terms_ip", "termsIp"),
    terms_lat: pickNumberOrString(source, "terms_lat", "termsLat"),
    terms_lon: pickNumberOrString(source, "terms_lon", "termsLon"),
    address: pickString(source, "address") ?? "",
    street: pickString(source, "street"),
    streetNumber: pickString(source, "streetNumber", "street_number"),
    streetComplement: pickString(source, "streetComplement", "street_complement"),
    neighborhood: pickString(source, "neighborhood"),
    city: pickString(source, "city"),
    state: pickString(source, "state"),
    zipCode: pickString(source, "zipCode", "zip_code"),
    plan: pickString(source, "plan"),
    paymentStatus: pickString(source, "paymentStatus", "payment_status") ?? "",
    monthlyFeeExempt: pickBoolean(source, "monthlyFeeExempt", "monthly_fee_exempt"),
    hasRegisteredDevice: pickBoolean(source, "hasRegisteredDevice", "has_registered_device"),
    deviceName: pickString(source, "deviceName", "device_name"),
    selfieUrl: pickString(source, "selfieUrl", "selfie_url"),
    canEdit: pickBoolean(source, "canEdit"),
    isAdmin: pickBoolean(source, "isAdmin", "is_admin"),
    kyc: normalizeKyc(source.kyc),
    documents: Array.isArray(source.documents) ? source.documents : [],
    representatives: Array.isArray(source.representatives) ? source.representatives.map((representative) => normalizeRepresentative(representative)) : [],
    clientCommission: pickString(source, "clientCommission", "client_commission") ?? "0",
    commissionRepresentatives: Array.isArray(source.commissionRepresentatives) ? source.commissionRepresentatives : [],
  } as AdminUserProfile;
}

function normalizeKyc(value: unknown): AdminUserProfile["kyc"] {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const consultations = Array.isArray(record.consultations)
    ? record.consultations.map((consultation) => {
        const item = toRecord(consultation);
        return {
          label: pickString(item, "label") ?? "",
          status: pickString(item, "status") ?? "",
          note: pickString(item, "note"),
          tone: pickString(item, "tone") as NonNullable<NonNullable<AdminUserProfile["kyc"]>["consultations"]>[number]["tone"],
        };
      })
    : undefined;

  return {
    taxIdStatus: pickString(record, "taxIdStatus", "tax_id_status") ?? "",
    currentlySanctioned: pickBoolean(record, "currentlySanctioned", "currently_sanctioned"),
    previouslySanctioned: pickBoolean(record, "previouslySanctioned", "previously_sanctioned"),
    sanctionsCount: pickNumber(record, "sanctionsCount", "sanctions_count") ?? 0,
    consultations,
  };
}

function normalizeRepresentative(value: unknown) {
  const record = toRecord(value);
  return {
    id: pickNumber(record, "id") ?? 0,
    createdAt: pickString(record, "createdAt", "created_at"),
    updatedAt: pickString(record, "updatedAt", "updated_at"),
    nome: pickString(record, "nome", "name") ?? "",
    nomeMae: pickString(record, "nomeMae", "mother_name", "motherName") ?? "",
    taxNumber: pickString(record, "taxNumber", "tax_number"),
    email: pickString(record, "email"),
    telefone: pickString(record, "telefone", "phoneNumber", "phone_number"),
    cep: pickString(record, "cep", "zipCode", "zip_code"),
    documentIssuanceDate: pickString(record, "documentIssuanceDate", "document_issuance_date"),
    documentExpirationDate: pickString(record, "documentExpirationDate", "document_expiration_date"),
    ownershipPercentage: pickNumber(record, "ownershipPercentage") ?? null,
    ultimateBeneficialOwner: typeof record.ultimateBeneficialOwner === "boolean" ? record.ultimateBeneficialOwner : null,
    documentos: Array.isArray(record.documentos) ? record.documentos : [],
  };
}

function toRecord(value: unknown) {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function pickString(record: Record<string, unknown>, ...keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string") return value;
    if (typeof value === "number" || typeof value === "boolean") return String(value);
  }
  return undefined;
}

function pickNumber(record: Record<string, unknown>, ...keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) return Number(value);
  }
  return undefined;
}

function pickBoolean(record: Record<string, unknown>, ...keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "boolean") return value;
    if (typeof value === "string") {
      const normalized = value.trim().toLowerCase();
      if (["true", "1", "sim", "yes", "y"].includes(normalized)) return true;
      if (["false", "0", "nao", "não", "no", "n"].includes(normalized)) return false;
    }
    if (typeof value === "number") return value !== 0;
  }
  return false;
}

function pickNumberOrString(record: Record<string, unknown>, ...keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim() !== "") return value;
  }
  return null;
}

export { apiBaseUrl };

function normalizeListPayload<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (!raw || typeof raw !== "object") return [];

  const record = raw as Record<string, unknown>;
  const items = record.data ?? record.items ?? record.content ?? record.results ?? record.solicitacoes;
  return Array.isArray(items) ? (items as T[]) : [];
}

function normalizeSinglePayload<T>(raw: unknown): T {
  const record = toRecord(raw);
  return (record.data ?? record.item ?? record.payload ?? record.solicitacao ?? raw) as T;
}
