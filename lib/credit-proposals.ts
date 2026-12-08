export type CreditProposalStatus =
  | "automatic_review"
  | "manual_review"
  | "pending_documents"
  | "waiting_signature"
  | "payment_queue"
  | "paid"
  | "rejected";

export type CreditProposal = {
  id: string;
  customerName: string;
  taxNumber: string;
  email: string;
  product: "Crédito pessoal - CP" | "Crédito PJ";
  leadSource: "LP" | "Site" | "IB" | "Agentes" | "Parceiro";
  birthDate: string;
  declaredIncome: number;
  requestedAmount: number;
  approvedAmount: number | null;
  installments: number;
  rate: number;
  riskScore: number;
  slaMinutes: number;
  slaStartedAt?: string | null;
  analyst: string;
  channel: "App" | "Web" | "Parceiro";
  device: string;
  status: CreditProposalStatus;
  stage: string;
  kycStatus: string;
  ocrStatus: string;
  createdAt: string;
  createdDate: string;
  bank: string;
  pixKey: string;
  flags: string[];
  decisionPath: "Aprovação automática" | "Mesa manual" | "Hard block";
  cetAnnual: number;
  monthlyInstallment: number;
  totalToPay: number;
  biometricScore: number;
  ocrScore: number;
  receitaScore: number;
  antifraudScore: number;
  openFinanceScore: number;
  scrSummary: { dividasCpf: number; dividasLp: number; total: number };
  deviceIp: string;
  deviceLocation: string;
  malwareStatus: string;
  decisionReason: string;
  documents: Array<{ label: string; status: string; note: string; kind: "document" | "selfie" | "income"; fileUrl?: string | null; downloadUrl?: string | null }>;
  timeline?: Array<{ time: string; title: string }>;
};

export type CartaCreditoLike = {
  id: number | string;
  createdAt?: string | null;
  updatedAt?: string | null;
  amount?: number | string | null;
  installments?: number | string | null;
  parcelas?: number | string | null;
  prazo?: number | string | null;
  prazoMeses?: number | string | null;
  months?: number | string | null;
  term?: number | string | null;
  status?: string | null;
  origem?: string | null;
  name?: string | null;
  taxNumber?: string | null;
  email?: string | null;
  phoneNumber?: string | null;
  userKind?: string | null;
  birthDate?: string | null;
  monthlyIncome?: number | string | null;
  reviewedAt?: string | null;
  rejectionReason?: string | null;
  documentSnapshotJson?: string | null;
  representativesSnapshotJson?: string | null;
  selfieReference?: string | null;
  agentMetadataJson?: string | null;
  agent_metadata_json?: string | null;
  providerRequestJson?: string | null;
  providerResponseJson?: string | null;
  hasSelfie?: boolean;
  hasDocuments?: boolean;
  hasProviderResponse?: boolean;
};

export function mapCartaCreditoToCreditProposal(item: CartaCreditoLike, index = 0): CreditProposal {
  item = { ...item,
    selfieReference: item.selfieReference ?? (item.hasSelfie ? "presente" : null),
    documentSnapshotJson: item.documentSnapshotJson ?? (item.hasDocuments ? "presente" : null),
    providerResponseJson: item.providerResponseJson ?? (item.hasProviderResponse ? "presente" : null),
  };
  const status = mapCartaCreditoStatus(item.status);
  const amount = typeof item.amount === "string" && /^\d+\.\d{1,2}$/.test(item.amount.trim())
    ? Number(item.amount)
    : toNumber(item.amount);
  const installments = getProposalInstallments(item) ?? 0;
  const leadSource = mapCartaCreditoLeadSource(item.origem);
  const channel = mapCartaCreditoChannel(item.origem);
  const createdAt = item.createdAt ? new Date(item.createdAt) : new Date();
  const slaMinutes = getElapsedMinutes(createdAt);
  const approvedAmount = item.status === "APROVADA" ? amount : null;
  const monthlyIncome = toNumber(item.monthlyIncome);
  const riskScore = getRiskScore(item.status, amount, monthlyIncome, index);
  const documents = buildDocuments(item);

  return {
    id: String(item.id),
    customerName: item.name || "Cliente não identificado",
    taxNumber: item.taxNumber || "Documento não informado",
    email: item.email || "E-mail não informado",
    product: item.userKind?.toUpperCase() === "PJ" ? "Crédito PJ" : "Crédito pessoal - CP",
    leadSource,
    birthDate: formatDateOnly(item.birthDate),
    declaredIncome: monthlyIncome,
    requestedAmount: amount,
    approvedAmount,
    installments,
    rate: 0,
    riskScore,
    slaMinutes,
    slaStartedAt: item.createdAt && !Number.isNaN(createdAt.getTime()) ? createdAt.toISOString() : null,
    analyst: item.reviewedAt ? "Mesa administrativa" : "Fila de análise",
    channel,
    device: item.selfieReference ? "Selfie vinculada" : "Dispositivo não informado",
    status,
    stage: getStageLabel(item.status),
    kycStatus: item.taxNumber ? "Dados cadastrais capturados" : "Cadastro incompleto",
    ocrStatus: documents.length ? "Documentos recebidos" : "Sem documentos anexados",
    createdAt: formatDateTime(item.createdAt),
    createdDate: toIsoDate(createdAt),
    bank: "G8 Conta Digital",
    pixKey: item.phoneNumber || "Contato não informado",
    flags: buildFlags(item, slaMinutes),
    decisionPath: item.status === "APROVADA" ? "Aprovação automática" : item.status === "REPROVADA" ? "Hard block" : "Mesa manual",
    cetAnnual: 0,
    monthlyInstallment: 0,
    totalToPay: 0,
    biometricScore: item.selfieReference ? 92 : 0,
    ocrScore: documents.length ? 84 : 0,
    receitaScore: item.taxNumber ? 100 : 0,
    antifraudScore: item.status === "REPROVADA" ? 35 : 76,
    openFinanceScore: monthlyIncome ? Math.min(96, Math.max(48, Math.round((monthlyIncome / Math.max(amount, 1)) * 100))) : 0,
    scrSummary: { dividasCpf: 0, dividasLp: 0, total: 0 },
    deviceIp: "Não informado",
    deviceLocation: getDeviceLocation(item.origem),
    malwareStatus: "Sem integração antifraude reportada",
    decisionReason: getDecisionReason(item),
    documents,
    timeline: buildTimeline(item),
  };
}

export function getProposalStagesFromRequests(proposals: CreditProposal[]) {
  return [
    { label: "Dados", total: proposals.length },
    { label: "Análise automática", total: proposals.filter((proposal) => proposal.status === "automatic_review").length },
    { label: "Mesa manual", total: proposals.filter((proposal) => proposal.status === "manual_review" || proposal.status === "pending_documents").length },
    { label: "Aguardando assinatura", total: proposals.filter((proposal) => proposal.status === "waiting_signature").length },
    { label: "Fila de pagamento", total: proposals.filter((proposal) => proposal.status === "payment_queue").length },
    { label: "Pago", total: proposals.filter((proposal) => proposal.status === "paid").length },
  ];
}

export function formatCurrency(value: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
}

export function formatPercent(value: number) {
  return `${value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
}

export function getCreditRiskChecks(proposal: CreditProposal) {
  return [
    { label: "Facematch biométrico", value: proposal.biometricScore, tone: "blue" },
    { label: "OCR CNH/RG match", value: proposal.ocrScore, tone: "indigo" },
    { label: "Validação Receita Federal", value: proposal.receitaScore, tone: "green" },
    { label: "Anti-fraud device score", value: proposal.antifraudScore, tone: proposal.antifraudScore >= 70 ? "lime" : "red" },
    { label: "Open Finance renda match", value: proposal.openFinanceScore, tone: "teal" },
  ] as const;
}

export function getCreditTimeline(proposal: CreditProposal) {
  return proposal.timeline ?? [];
}

function buildTimeline(item: CartaCreditoLike) {
  const events: Array<{ date: Date; title: string }> = [];

  addTimelineEvent(events, item.createdAt, "Solicitação enviada pelo cliente");

  if (item.documentSnapshotJson) {
    addTimelineEvent(events, item.createdAt, "Dados cadastrais e documentos capturados");
  }

  if (item.status === "PENDENTE") {
    addTimelineEvent(events, item.updatedAt ?? item.createdAt, "Solicitação em análise administrativa");
  }

  if (item.status === "APROVADA") {
    addTimelineEvent(events, item.reviewedAt ?? item.updatedAt, "Solicitação aprovada pelo admin");
  }

  if (item.status === "CANCELADA") {
    addTimelineEvent(events, item.reviewedAt ?? item.updatedAt, "Solicitação cancelada");
  }

  if (item.status === "REPROVADA") {
    addTimelineEvent(events, item.reviewedAt ?? item.updatedAt, item.rejectionReason ? `Solicitação reprovada · ${item.rejectionReason}` : "Solicitação reprovada");
  }

  if (item.providerResponseJson) {
    addTimelineEvent(events, item.reviewedAt ?? item.updatedAt, "Retorno CCB registrado");
  }

  return events
    .sort((left, right) => left.date.getTime() - right.date.getTime())
    .map((event) => ({ title: event.title, time: formatTimelineDate(event.date) }));
}

function addTimelineEvent(events: Array<{ date: Date; title: string }>, value: string | null | undefined, title: string) {
  if (!value) return;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return;
  if (events.some((event) => event.title === title && event.date.getTime() === date.getTime())) return;
  events.push({ date, title });
}

function mapCartaCreditoStatus(status?: string | null): CreditProposalStatus {
  if (status === "APROVADA") return "waiting_signature";
  if (status === "REPROVADA" || status === "CANCELADA") return "rejected";
  return "manual_review";
}

function getStageLabel(status?: string | null) {
  if (status === "APROVADA") return "Aprovada / CCB disparada";
  if (status === "REPROVADA") return "Reprovada";
  if (status === "CANCELADA") return "Cancelada";
  return "Em análise administrativa";
}

function mapCartaCreditoLeadSource(origem?: string | null): CreditProposal["leadSource"] {
  const normalized = normalizeOrigin(origem);
  if (normalized === "PUBLICA") return "LP";
  if (normalized === "AGENTE" || normalized === "AGENTES") return "Agentes";
  if (normalized === "PARCEIRO" || normalized === "PARCEIROS") return "Parceiro";
  return "IB";
}

function mapCartaCreditoChannel(origem?: string | null): CreditProposal["channel"] {
  const normalized = normalizeOrigin(origem);
  if (normalized === "PUBLICA") return "Web";
  if (normalized === "AGENTE" || normalized === "AGENTES" || normalized === "PARCEIRO" || normalized === "PARCEIROS") return "Parceiro";
  return "App";
}

function getDeviceLocation(origem?: string | null) {
  const normalized = normalizeOrigin(origem);
  if (normalized === "PUBLICA") return "Landing page";
  if (normalized === "AGENTE" || normalized === "AGENTES") return "Agentes";
  if (normalized === "PARCEIRO" || normalized === "PARCEIROS") return "Parceiro";
  return "Internet Banking";
}

function normalizeOrigin(origem?: string | null) {
  return String(origem ?? "").trim().toUpperCase();
}

function getDecisionReason(item: CartaCreditoLike) {
  if (item.rejectionReason) return item.rejectionReason;
  if (item.status === "APROVADA") return "Solicitação aprovada no backoffice.";
  if (item.status === "CANCELADA") return "Solicitação cancelada antes da aprovação.";
  return "Solicitação recebida do canal do cliente. Revise os dados capturados e aprove quando estiver pronta para disparar a CCB.";
}

function buildFlags(item: CartaCreditoLike, slaMinutes: number) {
  const leadSource = mapCartaCreditoLeadSource(item.origem);
  const flags = [leadSource === "LP" ? "Origem pública" : leadSource === "IB" ? "Internet Banking" : leadSource];
  if (slaMinutes > 45 && item.status === "PENDENTE") flags.push("SLA crítico");
  if (item.providerResponseJson) flags.push("Retorno CCB registrado");
  if (item.documentSnapshotJson) flags.push("Documentos capturados");
  return flags;
}

function buildDocuments(item: CartaCreditoLike): CreditProposal["documents"] {
  const documents: CreditProposal["documents"] = [];
  if (item.documentSnapshotJson) {
    documents.push({ label: "Documentos cadastrais", status: "Snapshot recebido", note: "Dados preservados no JSON da solicitação.", kind: "document" });
  }
  if (item.selfieReference) {
    documents.push({ label: "Selfie de referência", status: "Referência recebida", note: item.selfieReference, kind: "selfie" });
  }
  if (item.monthlyIncome) {
    documents.push({ label: "Renda declarada", status: "Disponível", note: formatCurrency(toNumber(item.monthlyIncome)), kind: "income" });
  }
  return documents.length ? documents : [{ label: "Documentos", status: "Não anexado", note: "Solicitação do Internet Banking usa os dados cadastrais já existentes.", kind: "document" }];
}

function getRiskScore(status: string | null | undefined, amount: number, income: number, index: number) {
  if (status === "APROVADA") return 760;
  if (status === "REPROVADA" || status === "CANCELADA") return 420;
  if (income > 0 && amount > 0) return Math.max(520, Math.min(820, Math.round((income / amount) * 900)));
  return 620 + (index % 4) * 18;
}

export function getBusinessMinutes(start: Date, end = new Date()) {
  if (Number.isNaN(start.getTime()) || end <= start) return 0;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit",
    weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  });
  let minutes = 0;
  // Evaluate hour blocks in Brasília time, including partial first and last hours.
  let cursor = Math.floor(start.getTime() / 3_600_000) * 3_600_000;
  const limit = end.getTime();
  while (cursor < limit) {
    const local = Object.fromEntries(parts.formatToParts(cursor).map((part) => [part.type, part.value]));
    const hour = Number(local.hour);
    if (local.weekday !== "Sat" && local.weekday !== "Sun" && hour >= 8 && hour < 18) {
      const from = Math.max(cursor, start.getTime());
      const to = Math.min(cursor + 3_600_000, limit);
      minutes += Math.max(0, (to - from) / 60_000);
    }
    cursor += 3_600_000;
  }
  return Math.floor(minutes);
}

function getElapsedMinutes(date: Date) {
  return getBusinessMinutes(date);
}

export function getProposalInstallments(item: CartaCreditoLike) {
  return firstPositiveInteger(
    pickDeep(item, installmentKeys),
    item.installments,
    item.parcelas,
    item.prazo,
    item.prazoMeses,
    item.months,
    item.term,
    pickFromJson(item.agentMetadataJson, installmentKeys),
    pickFromJson(item.agent_metadata_json, installmentKeys),
    pickFromJson(item.providerRequestJson, installmentKeys),
    pickFromJson(item.providerResponseJson, installmentKeys),
  );

}

function firstPositiveInteger(...values: unknown[]) {
  for (const value of values) {
    const number = toPositiveInteger(value);
    if (Number.isInteger(number) && number > 0) return number;
  }
  return null;
}

function toPositiveInteger(value: unknown) {
  if (typeof value === "string") {
    const direct = toNumber(value);
    if (Number.isInteger(direct) && direct > 0) return direct;
    const match = value.match(/\d+/);
    return match ? Number(match[0]) : 0;
  }
  return toNumber(value);
}

function pickFromJson(value: string | null | undefined, keys: string[]) {
  if (!value) return null;
  try {
    return pickDeep(JSON.parse(value), keys);
  } catch {
    return null;
  }
}

function pickDeep(value: unknown, keys: string[]): unknown {
  if (!value || typeof value !== "object") return null;
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = pickDeep(item, keys);
      if (found !== null && found !== undefined) return found;
    }
    return null;
  }

  const record = value as Record<string, unknown>;
  for (const key of keys) {
    if (record[key] !== null && record[key] !== undefined) return record[key];
  }

  for (const nested of Object.values(record)) {
    const found = pickDeep(nested, keys);
    if (found !== null && found !== undefined) return found;
  }

  return null;
}

const installmentKeys = [
  "installments",
  "installment",
  "parcelas",
  "numeroParcelas",
  "numero_parcelas",
  "quantidadeParcelas",
  "quantidade_parcelas",
  "qtdParcelas",
  "qtd_parcelas",
  "prazo",
  "prazoMeses",
  "prazo_meses",
  "months",
  "term",
  "termMonths",
  "term_months",
];

function toNumber(value: unknown) {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value === "string") {
    const normalized = value.replace(/\./g, "").replace(",", ".");
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

function toIsoDate(date: Date) {
  return Number.isNaN(date.getTime()) ? new Date().toISOString().slice(0, 10) : date.toISOString().slice(0, 10);
}

function formatDateOnly(value?: string | null) {
  if (!value) return "Não informado";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("pt-BR").format(date);
}

function formatDateTime(value?: string | null) {
  if (!value) return "Agora";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  }).format(date);
}

function formatTimelineDate(date: Date) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  }).format(date);
}

export function formatSlaDuration(minutes: number) {
  const total = Number.isFinite(minutes) ? Math.max(0, Math.floor(minutes)) : 0;
  if (total < 60) return `${total} min`;
  const hours = Math.floor(total / 60);
  const remaining = total % 60;
  return remaining ? `${hours} h ${remaining} min` : `${hours} h`;
}
