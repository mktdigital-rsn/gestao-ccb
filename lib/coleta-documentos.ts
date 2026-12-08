// Coleta documental por link (BRD Esteira de Crédito, Passo 03).
// Tipos compartilhados entre a rota interna, o modal de geração e o painel do dossiê.

export type ColetaDocumentoKind =
  | "RG_FRENTE"
  | "RG_VERSO"
  | "CNH_FRENTE"
  | "CNH_VERSO"
  | "SELFIE_COM_DOCUMENTO"
  | "COMPROVANTE_DE_RESIDENCIA"
  | "COMPROVANTE_DE_RENDA";

export type ColetaDocumentosStatus =
  | "NAO_SOLICITADA"
  | "AGUARDANDO_ENVIO"
  | "EM_ANDAMENTO"
  | "EM_ANALISE_HUMANA"
  | "EXPIRADA"
  | "BLOQUEADA"
  | "REVOGADA"
  | "ENCERRADA";

export type ColetaDocumentoSolicitado = {
  kind: string;
  label: string;
  received: boolean;
  acceptsPdf: boolean;
  /** A selfie é feita pela prova de vida da BigDataCorp (câmera), não por envio de arquivo. */
  liveness?: boolean;
};

export type ProvaDeVidaStatus = "NAO_SOLICITADA" | "NAO_INICIADA" | "EM_ANDAMENTO" | "APROVADA" | "REPROVADA";

export type ProvaDeVida = {
  status: ProvaDeVidaStatus;
  sessions: number;
  failures: number;
  checkedAt: string | null;
  /** Status do LivenessResult da BigDataCorp (ex.: live_person). */
  providerStatus: string | null;
  /** ResultCode do facematch da BigDataCorp (80 = aprovado). */
  faceMatchCode: number | null;
  images: ColetaDocumentoRecebido[];
};

export type ColetaDocumentoRecebido = {
  kind: string;
  label: string;
  source: "COLETA_DOCUMENTAL" | "SOLICITACAO" | string;
  receivedAt: string | null;
  contentType: string | null;
  previewUrl: string | null;
  status?: string | null;
  reviewable?: boolean;
};

export type DocumentoRevisao = "APROVADO" | "REPROVADO_ILEGIVEL" | "REPROVADO_POR_DADOS_INVALIDOS";

export const documentoStatusLabels: Record<string, string> = {
  APROVADO: "Aprovado",
  AGUARDANDO_ANALISE: "Aguardando análise",
  RECEBIDO_VIA_LINK: "Aguardando análise",
  REPROVADO_ILEGIVEL: "Reprovado: ilegível",
  REPROVADO_POR_DADOS_INVALIDOS: "Reprovado: dados inválidos",
};

export const documentoStatusClass: Record<string, string> = {
  APROVADO: "border-emerald-200 bg-emerald-50 text-emerald-700",
  REPROVADO_ILEGIVEL: "border-rose-200 bg-rose-50 text-rose-700",
  REPROVADO_POR_DADOS_INVALIDOS: "border-rose-200 bg-rose-50 text-rose-700",
};

export function documentoReprovado(status?: string | null) {
  return status === "REPROVADO_ILEGIVEL" || status === "REPROVADO_POR_DADOS_INVALIDOS";
}

export type ColetaDocumentosState = {
  status: ColetaDocumentosStatus;
  createdAt: string | null;
  expiresAt: string | null;
  completedAt: string | null;
  failedAttempts: number | null;
  requestedDocuments: ColetaDocumentoSolicitado[];
  documents: ColetaDocumentoRecebido[];
  availableDocuments: ColetaDocumentoSolicitado[];
  provaDeVida?: ProvaDeVida | null;
  dataRequested?: boolean;
  dataReceivedAt?: string | null;
  personalData?: DadosCadastrais | null;
  bigDataCorpPep?: boolean | null;
  identityChoice?: boolean;
  identityByLiveness?: boolean;
  minimumDossierApproved?: boolean;
};

export type DadosCadastrais = {
  zipCode: string | null;
  street: string | null;
  streetNumber: string | null;
  streetComplement: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
  maritalStatus: string | null;
  nationality: string | null;
  occupation: string | null;
  admissionDate: string | null;
  pep: boolean | null;
  releaseBank: string | null;
  releaseBranch: string | null;
  releaseAccount: string | null;
  releasePixKey: string | null;
};

export type ColetaDocumentosLink = {
  link: string;
  message: string;
  whatsappUrl: string | null;
  expiresAt: string;
  requestedDocuments: ColetaDocumentoSolicitado[];
  dataRequested?: boolean;
  identityChoice?: boolean;
  status: ColetaDocumentosStatus;
};

export const IDENTIDADE_RG = ["RG_FRENTE", "RG_VERSO"];
export const IDENTIDADE_CNH = ["CNH_FRENTE", "CNH_VERSO"];
export const IDENTIDADE_KINDS = [...IDENTIDADE_RG, ...IDENTIDADE_CNH];

export function identidadeRecebida(documents: ColetaDocumentoSolicitado[]) {
  const recebido = (kind: string) => documents.some((document) => document.kind === kind && document.received);
  if (IDENTIDADE_RG.every(recebido)) return "RG";
  if (IDENTIDADE_CNH.every(recebido)) return "CNH";
  return null;
}

// A prova de vida vem primeiro, acima dos documentos enviados por arquivo (mesma ordem da página do cliente).
export const COLETA_DOCUMENTOS: { kind: ColetaDocumentoKind; label: string; hint: string }[] = [
  { kind: "SELFIE_COM_DOCUMENTO", label: "Prova de vida (selfie)", hint: "Câmera, pela BigDataCorp. O cliente só conclui com a prova de vida aprovada." },
  { kind: "RG_FRENTE", label: "RG - Frente", hint: "Foto" },
  { kind: "RG_VERSO", label: "RG - Verso", hint: "Foto" },
  { kind: "CNH_FRENTE", label: "CNH - Frente", hint: "Foto" },
  { kind: "CNH_VERSO", label: "CNH - Verso", hint: "Foto" },
  { kind: "COMPROVANTE_DE_RESIDENCIA", label: "Comprovante de residência", hint: "Foto ou PDF" },
  { kind: "COMPROVANTE_DE_RENDA", label: "Comprovante de renda", hint: "Foto ou PDF" },
];

export const COLETA_DOCUMENTOS_PADRAO: ColetaDocumentoKind[] = [
  "SELFIE_COM_DOCUMENTO",
  "COMPROVANTE_DE_RESIDENCIA",
];

/** Disparado ao gerar um link, para o painel do dossiê recarregar na hora. */
export const COLETA_DOCUMENTOS_EVENT = "coleta-documentos-updated";

/** Status em que o painel continua consultando o backend à espera de arquivos novos. */
export const COLETA_STATUS_EM_ABERTO: ColetaDocumentosStatus[] = ["AGUARDANDO_ENVIO", "EM_ANDAMENTO"];

export const COLETA_STATUS_PROPOSTA = [
  "PENDENTE",
  "ANALISE_CREDITO_EM_ANDAMENTO",
  "ANALISE_CREDITO_AGUARDANDO_DECISAO",
  "ANALISE_CREDITO_CONCLUIDA",
  "AGUARDANDO_DOCUMENTACAO_KYC",
  "DOCUMENTACAO_KYC_ENVIADA",
  "KYC_EM_ANALISE",
  "KYC_REPROVADO",
];

export function podeGerarColeta(status: string | null | undefined) {
  return status != null && COLETA_STATUS_PROPOSTA.includes(status);
}

export const coletaStatusLabels: Record<ColetaDocumentosStatus, string> = {
  NAO_SOLICITADA: "Não solicitada",
  AGUARDANDO_ENVIO: "Aguardando envio do cliente",
  EM_ANDAMENTO: "Cliente enviando documentos",
  EM_ANALISE_HUMANA: "Em análise humana",
  EXPIRADA: "Link expirado",
  BLOQUEADA: "Link bloqueado por tentativas",
  REVOGADA: "Link substituído",
  ENCERRADA: "Coleta encerrada",
};

export const coletaStatusClass: Record<ColetaDocumentosStatus, string> = {
  NAO_SOLICITADA: "border-slate-200 bg-slate-50 text-slate-700",
  AGUARDANDO_ENVIO: "border-amber-200 bg-amber-50 text-amber-800",
  EM_ANDAMENTO: "border-sky-200 bg-sky-50 text-sky-800",
  EM_ANALISE_HUMANA: "border-emerald-200 bg-emerald-50 text-emerald-800",
  EXPIRADA: "border-red-200 bg-red-50 text-red-700",
  BLOQUEADA: "border-red-200 bg-red-50 text-red-700",
  REVOGADA: "border-slate-200 bg-slate-50 text-slate-700",
  ENCERRADA: "border-slate-200 bg-slate-50 text-slate-700",
};

export const provaDeVidaLabels: Record<ProvaDeVidaStatus, string> = {
  NAO_SOLICITADA: "Não solicitada",
  NAO_INICIADA: "Não iniciada",
  EM_ANDAMENTO: "Em andamento",
  APROVADA: "Aprovada",
  REPROVADA: "Reprovada",
};

export const provaDeVidaClass: Record<ProvaDeVidaStatus, string> = {
  NAO_SOLICITADA: "border-slate-200 bg-slate-50 text-slate-700",
  NAO_INICIADA: "border-amber-200 bg-amber-50 text-amber-800",
  EM_ANDAMENTO: "border-sky-200 bg-sky-50 text-sky-800",
  APROVADA: "border-emerald-200 bg-emerald-50 text-emerald-800",
  REPROVADA: "border-red-200 bg-red-50 text-red-700",
};

export function formatColetaDateTime(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(date);
}
