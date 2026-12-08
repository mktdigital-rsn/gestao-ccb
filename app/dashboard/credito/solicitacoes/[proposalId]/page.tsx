import { Suspense, type ReactNode } from "react";
import { ProposalSectionSkeleton } from "@/components/proposal-detail-skeleton";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, CheckCircle2, Clock3, Eye, FileCheck2, FileText, Mail, MapPin, Phone, ShieldCheck, UserRound } from "lucide-react";

import { AdminShell } from "@/components/admin-shell";
import { CartaCreditoAdminActions } from "@/components/carta-credito-admin-actions";
import { ColetaDocumentosPanel } from "@/components/coleta-documentos-panel";
import { CreditAnalysisServicePanel } from "@/components/credit-analysis-service-panel";
import { CreditAnalysisOverview } from "@/components/credit-analysis-overview";
import { DocumentsOverview } from "@/components/documents-overview";
import { ImageGallery } from "@/components/image-gallery";
import { PdfPreviewDialog } from "@/components/pdf-preview-dialog";
import { PrintProposalButton } from "@/components/print-proposal-button";
import { ProposalCreditCosts } from "@/components/proposal-credit-costs";
import { ProposalNegativeIndicatorsAlert } from "@/components/proposal-negative-indicators-alert";
import { ProposalRiskScoreBadge } from "@/components/proposal-risk-score-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatColetaDateTime, podeGerarColeta, type ColetaDocumentosState } from "@/lib/coleta-documentos";
import { getColetaDocumentos } from "@/lib/coleta-documentos-server";
import { findActiveDuplicate, findNewerReapplication } from "@/lib/credit-duplicate";
import { formatSlaDuration, formatCurrency, getProposalInstallments, mapCartaCreditoToCreditProposal } from "@/lib/credit-proposals";
import { getCartaCreditoSolicitacao, getCartaCreditoSolicitacoes, getUser, getUsers, type AdminUserProfile, type CartaCreditoSolicitacao } from "@/lib/server-api";

export default async function CreditProposalDetailPage({ params }: { params: Promise<{ proposalId: string }> }) {
  const { proposalId } = await params;
  const solicitacao = await getCartaCreditoSolicitacao(proposalId);

  if (!solicitacao) notFound();

  // Start independent reads together; only the proposal itself blocks the header.
  const relatedProposals = getCartaCreditoSolicitacoes({ hydrate: false }).catch(() => []);
  const userProfile = getProposalUser(solicitacao);
  const coletaDocumentos = getColetaDocumentos(solicitacao.id);
  const proposal = mapCartaCreditoToCreditProposal(solicitacao);
  const isBusiness = solicitacao.userKind?.trim().toUpperCase() === "PJ" || solicitacao.taxNumber?.replace(/\D/g, "").length === 14;
  const canReview = solicitacao.status === "PENDENTE";

  return (
    <AdminShell>
      <div className="credit-ui space-y-6">
        <header className="rounded-[24px] bg-[#f4f5f6] px-7 py-8 shadow-[inset_0_1px_0_rgba(255,255,255,.75)]">
          <div className="flex flex-col gap-7 xl:flex-row xl:items-end xl:justify-between">
            <div className="min-w-0">
              <Button asChild variant="ghost" size="sm" className="-ml-2 mb-4 rounded-md text-slate-600 hover:bg-white hover:text-slate-950">
                <Link href="/dashboard/credito/solicitacoes">
                  <ArrowLeft className="size-4" />
                  Voltar para solicitações
                </Link>
              </Button>
              <h1 className="max-w-[920px] text-[clamp(2rem,3.3vw,3.8rem)] font-black uppercase leading-[0.94] tracking-normal text-slate-950">
                Proposta <span className="text-[var(--brand-accent)]">{proposal.id}</span>
              </h1>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <InfoBadge label="Nome" value={proposal.customerName} className="border-slate-200 bg-white text-slate-800" />
                <InfoBadge label={taxDocumentLabel(proposal.taxNumber)} value={proposal.taxNumber} className="border-sky-200 bg-sky-50 text-sky-800" />
                <InfoBadge label="Origem" value={proposal.channel} className="border-emerald-200 bg-emerald-50 text-emerald-800" />
                <InfoBadge label="Data" value={proposal.createdAt} className="border-amber-200 bg-amber-50 text-amber-800" />
                <InfoBadge label="Valor total" value={formatCurrency(proposal.requestedAmount)} className="border-violet-200 bg-violet-50 text-violet-800" />
                <InfoBadge label="Parcelas" value={(proposal.installments ? `${proposal.installments}x` : "—")} className="border-rose-200 bg-rose-50 text-rose-800" />
                <ProposalRiskScoreBadge proposalId={proposal.id} />
              </div>
              <ProposalNegativeIndicatorsAlert proposalId={solicitacao.id} />
            </div>
            <div className="w-full max-w-[300px] rounded-md border border-orange-100 bg-white p-4 shadow-[0_12px_28px_rgba(15,23,42,.08)] xl:shrink-0">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="inline-flex items-center gap-2 font-bold text-slate-700"><Clock3 className="size-4 text-[var(--brand-accent)]" /> SLA da proposta</span>
                <strong className={proposal.slaMinutes > 45 ? "text-red-700" : "text-[var(--brand-accent)]"}>{formatSlaDuration(proposal.slaMinutes)}</strong>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-sm bg-slate-100">
                <div className={proposal.slaMinutes > 45 ? "h-full rounded-sm bg-red-400" : "h-full rounded-sm bg-[linear-gradient(90deg,var(--credit-brand-accent,#e25700),var(--credit-brand-end,#f59e0b))]"} style={{ width: `${Math.min(100, proposal.slaMinutes * 1.6)}%` }} />
              </div>
              <PrintProposalButton />
            </div>
          </div>
        </header>

        <Suspense fallback={<ProposalSectionSkeleton label="Verificando solicitações relacionadas" />}>
          <RelatedProposals solicitacao={solicitacao} proposals={relatedProposals} />
        </Suspense>

        <Suspense fallback={<ProposalSectionSkeleton label="Carregando dados e documentos da solicitação" />}>
          <CapturedData solicitacao={solicitacao} coleta={coletaDocumentos} profile={userProfile} />
        </Suspense>

        <Card className="credit-panel overflow-hidden py-0">
          <CardHeader className="credit-panel-header border-b">
            <CardTitle className="flex items-center gap-2 text-base text-slate-950">
              <span className="credit-icon"><ShieldCheck className="size-4" /></span>
              Mesa de decisão e análise oficial
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5 p-4 lg:p-5">
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
              <div className="rounded-md border bg-white p-4">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Status da solicitação</p>
                <p className="mt-2 text-xl font-black text-slate-950">{formatProposalDetailStatus(solicitacao.status)}</p>
                {solicitacao.status.trim().toUpperCase() === "REPROVADA" && (
                  <dl className="mt-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-900">
                    <dt className="font-semibold">Motivo da reprovação</dt>
                    <dd className="mt-1 whitespace-pre-wrap break-words">{solicitacao.rejectionReason?.trim() || "Motivo não informado."}</dd>
                  </dl>
                )}
                <p className="mt-2 text-sm font-semibold leading-6 text-slate-600">
                  Rode a análise oficial, confira OCR/documentoscopia, risco financeiro e KYC, depois aprove ou cancele a proposta no mesmo bloco.
                </p>
              </div>
              <div className="rounded-md border border-emerald-100 bg-emerald-50 p-4">
                <p className="flex items-center gap-2 text-xs font-black uppercase tracking-wide text-emerald-700">
                  <CheckCircle2 className="size-4" />
                  Ação final
                </p>
                <div className="mt-4">
                  <Suspense fallback={<p className="text-sm text-slate-600">Consultando documentos da conta…</p>}><ProposalActions solicitacao={solicitacao} canReview={canReview} profile={userProfile} /></Suspense>
                </div>
              </div>
            </div>
            <CreditAnalysisServicePanel proposalId={solicitacao.id} />
          </CardContent>
        </Card>

        <Suspense fallback={<ProposalSectionSkeleton label="Carregando coleta documental" />}><CollectionPanel proposalId={solicitacao.id} proposalStatus={solicitacao.status} origem={solicitacao.origem} coleta={coletaDocumentos} profile={userProfile} /></Suspense>

        <ProposalCreditCosts
          key={proposal.id}
          proposalId={proposal.id}
          amount={proposal.requestedAmount}
          installments={getProposalInstallments(solicitacao)}
          isBusiness={isBusiness}
        />


        <Suspense fallback={<ProposalSectionSkeleton label="Carregando documentos e análise complementar" />}>
          <SupplementaryAnalysis solicitacao={solicitacao} profile={userProfile} />
        </Suspense>
      </div>
    </AdminShell>
  );
}

async function RelatedProposals({ solicitacao, proposals }: { solicitacao: CartaCreditoSolicitacao; proposals: Promise<CartaCreditoSolicitacao[]> }) {
  const allProposals = await proposals;
  const duplicate = findActiveDuplicate(solicitacao, allProposals);
  const newerReapplication = findNewerReapplication(solicitacao, allProposals);
  return <>
        {duplicate ? <Link href={`/dashboard/credito/solicitacoes/${duplicate.id}`} className="block rounded-md border border-amber-300 bg-amber-50 p-4 text-sm font-semibold text-amber-900 transition-colors hover:border-amber-400 hover:bg-amber-100">
          Lead reaplicado / duplicado: existe proposta ativa <span className="underline decoration-amber-400 underline-offset-2">#{String(duplicate.id)}</span> para este CPF/CNPJ nos últimos 30 dias. Indicador local; a deduplicação da entrada depende da API.
        </Link> : null}

        {newerReapplication ? <Link href={`/dashboard/credito/solicitacoes/${newerReapplication.id}`} className="block rounded-md border border-amber-300 bg-amber-50 p-4 text-sm font-semibold text-amber-900 transition-colors hover:border-amber-400 hover:bg-amber-100">
          Lead reaplicado depois: existe proposta mais recente <span className="underline decoration-amber-400 underline-offset-2">#{String(newerReapplication.id)}</span> para este CPF/CNPJ nos últimos 30 dias. Indicador local; a deduplicação da entrada depende da API.
        </Link> : null}

  </>;
}

async function getProposalUser(solicitacao: CartaCreditoSolicitacao): Promise<AdminUserProfile | null> {
  if (solicitacao.userId != null) return getUser(String(solicitacao.userId));
  const taxNumber = solicitacao.taxNumber?.replace(/\D/g, "");
  if (!taxNumber || ![11, 14].includes(taxNumber.length)) return null;
  const users = await getUsers({ query: taxNumber });
  const matches = users.items.filter((user) => user.taxNumber.replace(/\D/g, "") === taxNumber);
  // Não associe documentos quando houver mais de uma conta para o mesmo CPF/CNPJ.
  return matches.length === 1 ? getUser(String(matches[0].id)) : null;
}

function hasApprovedAccountDocuments(user: AdminUserProfile | null) {
  return Boolean(user?.documents.length && user.documents.every((document) => document.status === "APROVADO"));
}

const STATUS_APROVAVEIS = ["DOCUMENTACAO_KYC_ENVIADA", "KYC_APROVADO", "AGUARDANDO_APROVACAO_CCB"];

async function ProposalActions({ solicitacao, canReview, profile }: { solicitacao: CartaCreditoSolicitacao; canReview: boolean; profile: Promise<AdminUserProfile | null> }) {
  const user = await profile;
  const status = solicitacao.status.trim().toUpperCase().replace(/\s+/g, "_");
  return <CartaCreditoAdminActions id={solicitacao.id} canReview={canReview} canApprove={STATUS_APROVAVEIS.includes(status)} canCollectDocuments={podeGerarColeta(solicitacao.status)} hideDocumentCollection={solicitacao.origem !== "IB" && hasApprovedAccountDocuments(user)} creditAnalysisRequired={false} taxNumber={solicitacao.taxNumber} birthDate={solicitacao.birthDate} />;
}

async function CapturedData({ solicitacao, coleta, profile }: { solicitacao: CartaCreditoSolicitacao; coleta: Promise<ColetaDocumentosState | null>; profile: Promise<AdminUserProfile | null> }) {
  const [state, user] = await Promise.all([coleta, profile]);
  return <>
    <CapturedDataPanel solicitacao={solicitacao} files={state?.documents} livenessImages={state?.provaDeVida?.images} hasAccountDocuments={Boolean(user?.documents.length)} />
    {solicitacao.origem !== "IB" && user?.documents.length ? <div>
      <p className="text-sm font-semibold text-slate-600">Documentos reaproveitados da conta do cliente, com os mesmos arquivos e status do Comply.</p>
      <DocumentsOverview user={user} />
    </div> : null}
  </>;
}

async function CollectionPanel({ proposalId, proposalStatus, origem, coleta, profile }: { origem?: string | null; proposalId: string | number; proposalStatus?: string | null; coleta: Promise<ColetaDocumentosState | null>; profile: Promise<AdminUserProfile | null> }) {
  const [state, user] = await Promise.all([coleta, profile]);
  if (origem === "IB") return <ColetaDocumentosPanel proposalId={proposalId} proposalStatus={proposalStatus ?? null} initialState={state} accountDocuments={
    user?.documents.length ? <>
      <p className="text-sm font-semibold text-slate-600">Documentos da conta do Internet Banking reaproveitados do Compliance. Você pode escolher livremente os itens de uma nova coleta.</p>
      <DocumentsOverview user={{ ...user, canEdit: user.canEdit }} />
    </> : <p role="alert" className="text-sm font-semibold text-amber-800">Nenhum documento foi retornado pelo Compliance para esta conta. Confira o cadastro do usuário.</p>
  } />;
  if (hasApprovedAccountDocuments(user)) return <p className="rounded-md border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">Os documentos da conta já estão aprovados. Não é necessário solicitar nova coleta documental.</p>;
  return <ColetaDocumentosPanel proposalId={proposalId} proposalStatus={proposalStatus ?? null} initialState={state} />;
}

async function SupplementaryAnalysis({ solicitacao, profile }: { solicitacao: CartaCreditoSolicitacao; profile: Promise<AdminUserProfile | null> }) {
  const userProfile = await profile;
  const baseProposal = mapCartaCreditoToCreditProposal(solicitacao);
  const proposal = { ...baseProposal, documents: userProfile?.documents.length ? userProfile.documents.map(mapUserDocumentToProposalDocument) : baseProposal.documents };
  return <>
    <CreditAnalysisOverview proposal={proposal} showRiskDossier={false} showDecision={false} />
  </>;
}

// Rótulos exclusivos dos detalhes; preserve o status original nas regras e ações da API.
function formatProposalDetailStatus(status: string) {
  switch (status.trim().toUpperCase().replace(/\s+/g, "_")) {
    case "PENDENTE":
      return "Aguardando análise de crédito";
    case "DOCUMENTACAO_KYC_ENVIADA":
      return "Aguardando análise de KYC/Documentos";
    case "AGUARDANDO_ESCROW":
      return "Aguardando lockup";
    default:
      return status;
  }
}

function InfoBadge({ label, value, className }: { label: string; value: string; className: string }) {
  return (
    <span className={`inline-flex min-h-14 flex-col justify-center gap-1 rounded-md border px-3.5 py-2 ${className}`}>
      <span className="text-[11px] font-bold uppercase tracking-wide opacity-70">{label}</span>
      <span className="text-base font-semibold leading-tight">{value}</span>
    </span>
  );
}

function taxDocumentLabel(value: string) {
  return value.replace(/\D/g, "").length > 11 ? "CNPJ" : "CPF";
}

function CapturedDataPanel({
  solicitacao,
  files,
  livenessImages,
  hasAccountDocuments,
}: {
  solicitacao: CartaCreditoSolicitacao;
  files?: ColetaDocumentosState["documents"];
  livenessImages?: ColetaDocumentosState["documents"];
  hasAccountDocuments: boolean;
}) {
  return (
    <Card className="credit-panel overflow-hidden py-0">
      <CardHeader className="credit-panel-header border-b">
        <CardTitle className="flex items-center gap-2 text-base text-slate-950">
          <span className="credit-icon"><UserRound className="size-4" /></span>
          Dados capturados da solicitação
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5 p-4">
        <div className="grid gap-4 md:grid-cols-4">
          <Metric label="Origem" value={solicitacao.origem || "—"} />
          <Metric label="Criado em" value={formatDateTime(solicitacao.createdAt)} />
          <Metric label="Valor solicitado" value={formatCurrency(toNumber(solicitacao.amount))} />
          <Metric label="Valor aprovado" value={solicitacao.status === "APROVADA" ? formatCurrency(toNumber(solicitacao.amount)) : "Em análise"} />
        </div>

        <div className="grid gap-5 xl:grid-cols-2">
          <DetailsCard
            icon={<UserRound className="size-4" />}
            title="Cliente"
            entries={[
              { label: "Nome", value: solicitacao.name, wide: true },
              { label: "CPF/CNPJ", value: formatTaxNumber(solicitacao.taxNumber) },
              { label: "Tipo", value: formatUserKind(solicitacao.userKind), tone: "orange" },
              { label: "E-mail", value: solicitacao.email, icon: <Mail className="size-3.5" />, wide: true },
              { label: "Telefone", value: formatPhone(solicitacao.phoneNumber), icon: <Phone className="size-3.5" /> },
              { label: "Nascimento", value: formatDate(solicitacao.birthDate), icon: <CalendarDays className="size-3.5" /> },
              { label: "Renda mensal", value: solicitacao.monthlyIncome ? formatCurrency(toNumber(solicitacao.monthlyIncome)) : null, tone: "green" },
              { label: "Estado civil", value: formatMaritalStatus(solicitacao.maritalStatus) },
              { label: "Nacionalidade", value: solicitacao.nationality },
              { label: "Nome da mãe", value: solicitacao.motherName },
              { label: "Nome do pai", value: solicitacao.fatherName },
            ]}
          />
          <DetailsCard
            icon={<MapPin className="size-4" />}
            title="Endereço e documentos"
            entries={[
              { label: "CEP", value: formatCep(solicitacao.zipCode), tone: "orange" },
              { label: "Cidade/UF", value: [solicitacao.city, solicitacao.state].filter(Boolean).join(" / "), wide: true },
              { label: "Rua", value: solicitacao.street, wide: true },
              { label: "Número", value: solicitacao.streetNumber },
              { label: "Complemento", value: solicitacao.streetComplement },
              { label: "Bairro", value: solicitacao.neighborhood },
              { label: "RG", value: solicitacao.rgNumber },
              { label: "Órgão emissor", value: solicitacao.documentIssuingOrgan },
              { label: "UF emissão", value: solicitacao.documentIssuanceState },
              { label: "Data emissão", value: formatDate(solicitacao.documentIssuanceDate), icon: <CalendarDays className="size-3.5" /> },
            ]}
          />
        </div>

        <div className="grid gap-5 xl:grid-cols-3">
          {(!hasAccountDocuments || parseDocumentsSnapshot(solicitacao.documentSnapshotJson, files).length > 0 || Boolean(livenessImages?.length)) && <SnapshotList
            title="Documentos"
            emptyText="Nenhum documento capturado na solicitação."
            items={[...parseDocumentsSnapshot(solicitacao.documentSnapshotJson, files), ...livenessSnapshotItems(livenessImages)]}
          />}
          <SnapshotList
            title="Representantes"
            emptyText="Conta PF sem representantes vinculados."
            items={parseRepresentativesSnapshot(solicitacao.representativesSnapshotJson)}
          />
          <SnapshotList
            title="Retorno CCB"
            emptyText="A CCB ainda não retornou dados para esta solicitação."
            items={parseProviderResponseSnapshot(solicitacao.providerResponseJson)}
          />
        </div>
      </CardContent>
    </Card>
  );
}

function mapUserDocumentToProposalDocument(document: AdminUserProfile["documents"][number]) {
  return {
    label: document.name,
    status: formatDocumentStatusLabel(document.status),
    note: "Documento cadastrado no perfil do usuário.",
    kind: document.name.toLowerCase().includes("selfie") ? "selfie" as const : "document" as const,
    fileUrl: document.fileUrl,
    downloadUrl: document.downloadUrl ?? document.fileUrl,
  };
}

function formatDocumentStatusLabel(status: string) {
  const labels: Record<string, string> = {
    APROVADO: "Aprovado",
    AGUARDANDO_ANALISE: "Aguardando análise",
    REPROVADO_ILEGIVEL: "Ilegível",
    REPROVADO_POR_DADOS_INVALIDOS: "Dados inválidos",
  };
  return labels[status] ?? status;
}

type DetailEntry = {
  label: string;
  value: string | number | null | undefined;
  icon?: ReactNode;
  tone?: "default" | "orange" | "green";
  wide?: boolean;
};

function DetailsCard({ icon, title, entries }: { icon: ReactNode; title: string; entries: DetailEntry[] }) {
  const visibleEntries = entries.filter((entry) => hasVisibleValue(entry.value));

  return (
    <div className="rounded-md border bg-white p-4 shadow-sm">
      <h2 className="flex items-center gap-2 text-sm font-black text-slate-950">
        <span className="text-[var(--brand-accent)]">{icon}</span>
        {title}
      </h2>
      <dl className="mt-4 grid gap-3 sm:grid-cols-2">
        {visibleEntries.map((entry) => (
          <div key={entry.label} className={`${entry.wide ? "sm:col-span-2" : ""} rounded-md border border-slate-200 bg-slate-50 p-3`}>
            <dt className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wide text-slate-500">
              {entry.icon && <span className="text-[var(--brand-accent)]">{entry.icon}</span>}
              {entry.label}
            </dt>
            <dd className={`mt-1 break-words text-sm font-medium ${detailToneClass(entry.tone)}`}>{entry.value}</dd>
          </div>
        ))}
      </dl>
      {!visibleEntries.length && <p className="mt-4 rounded-md border border-dashed border-slate-200 bg-slate-50 p-3 text-sm font-semibold text-slate-500">Nenhum dado disponível.</p>}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border bg-white p-3 shadow-sm">
      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-2 text-base font-semibold text-slate-950">{value}</p>
    </div>
  );
}

function hasVisibleValue(value: DetailEntry["value"]) {
  if (value === null || value === undefined) return false;
  if (typeof value === "string") {
    const normalized = value.trim();
    return Boolean(normalized && normalized !== "—" && normalized.toLowerCase() !== "null");
  }
  return true;
}

function detailToneClass(tone: DetailEntry["tone"]) {
  if (tone === "orange") return "text-[var(--brand-accent)]";
  if (tone === "green") return "text-emerald-700";
  return "text-slate-950";
}

function formatTaxNumber(value?: string | null) {
  const digits = onlyDigits(value);
  if (digits.length === 11) return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  if (digits.length === 14) return digits.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
  return value;
}

function formatPhone(value?: string | null) {
  const digits = onlyDigits(value);
  if (digits.length === 11) return digits.replace(/(\d{2})(\d{5})(\d{4})/, "($1) $2-$3");
  if (digits.length === 10) return digits.replace(/(\d{2})(\d{4})(\d{4})/, "($1) $2-$3");
  return value;
}

function formatCep(value?: string | null) {
  const digits = onlyDigits(value);
  if (digits.length === 8) return digits.replace(/(\d{5})(\d{3})/, "$1-$2");
  return value;
}

function onlyDigits(value?: string | null) {
  return value?.replace(/\D/g, "") ?? "";
}

function formatUserKind(value?: string | null) {
  const normalized = value?.trim().toUpperCase();
  if (normalized === "PF") return "Pessoa física";
  if (normalized === "PJ") return "Pessoa jurídica";
  return value;
}

function formatMaritalStatus(value?: string | null) {
  const normalized = value?.trim();
  if (!normalized) return null;
  const labels: Record<string, string> = {
    "0": "Não informado",
    "1": "Solteiro(a)",
    "2": "Casado(a)",
    "3": "Separado(a)",
    "4": "Divorciado(a)",
    "5": "Viúvo(a)",
    solteiro: "Solteiro(a)",
    solteira: "Solteiro(a)",
    casado: "Casado(a)",
    casada: "Casado(a)",
    separado: "Separado(a)",
    separada: "Separado(a)",
    divorciado: "Divorciado(a)",
    divorciada: "Divorciado(a)",
    viuvo: "Viúvo(a)",
    viuva: "Viúvo(a)",
  };
  return labels[normalized.toLowerCase()] ?? normalized;
}

function SnapshotList({ title, emptyText, items }: { title: string; emptyText: string; items: SnapshotItem[] }) {
  return (
    <div className="rounded-md border bg-white p-4 shadow-sm">
      <h2 className="flex items-center gap-2 text-sm font-black text-slate-950">
        <FileCheck2 className="size-4 text-[var(--brand-accent)]" />
        {title}
      </h2>
      {items.length ? (
        <div className="mt-3 max-h-80 space-y-2 overflow-y-auto pr-1">
          {items.map((item) => (
            <div key={`${item.title}-${item.subtitle}-${item.detail}`} className="rounded-md border border-slate-200 bg-slate-50 p-3">
              <p className="text-sm font-bold text-slate-950">{item.title}</p>
              {item.subtitle && item.status ? (
                <Badge variant="outline" className={`mt-1 rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.15em] ${item.status.tone}`}>
                  {item.subtitle}
                </Badge>
              ) : item.subtitle ? (
                <p className="mt-1 text-xs font-semibold text-[var(--brand-accent)]">{item.subtitle}</p>
              ) : null}
              {item.detail && <p className="mt-1 break-words text-xs leading-5 text-slate-500">{item.detail}</p>}
              {item.file ? (
                <div className="mt-2 flex items-center gap-3">
                  {item.file.url ? (
                    <>
                      <SnapshotFileThumbnail title={item.title} url={item.file.url} contentType={item.file.contentType} />
                      <Button asChild variant="outline" size="sm" className="h-8 rounded-md border-slate-200 bg-white px-3">
                        <a href={item.file.url} target="_blank" rel="noreferrer">
                          <Eye className="size-4" />
                          Abrir arquivo
                        </a>
                      </Button>
                    </>
                  ) : (
                    <span className="text-xs text-muted-foreground">Arquivo indisponível</span>
                  )}
                </div>
              ) : null}
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-3 rounded-md border border-dashed border-slate-200 bg-slate-50 p-3 text-sm font-semibold leading-6 text-slate-500">
          {emptyText}
        </p>
      )}
    </div>
  );
}

/**
 * Miniatura no mesmo padrão do DocumentsOverview: imagem abre ampliada no ImageGallery,
 * PDF abre no PdfPreviewDialog (via /api/document-preview) e outros tipos mostram só o ícone.
 */
function SnapshotFileThumbnail({ title, url, contentType }: { title: string; url: string; contentType: string | null }) {
  const kind = snapshotFileKind(url, contentType);
  const frame = "flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-white";

  if (kind === "image") {
    return (
      <ImageGallery images={[{ src: url, alt: title }]}>
        {/* Preview direto da URL do arquivo; manter como img evita configuração extra de remote patterns. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={title} width="56" height="56" loading="lazy" className={`${frame} cursor-zoom-in object-cover`} />
      </ImageGallery>
    );
  }
  if (kind === "pdf") {
    return (
      <PdfPreviewDialog title={title} previewSrc={`/api/document-preview?src=${encodeURIComponent(url)}`}>
        <span className={`${frame} cursor-zoom-in`}>
          <FileText aria-hidden="true" className="size-6 text-slate-400" />
        </span>
      </PdfPreviewDialog>
    );
  }
  return (
    <span className={frame}>
      <FileText aria-hidden="true" className="size-6 text-slate-400" />
    </span>
  );
}

function snapshotFileKind(url: string, contentType: string | null) {
  if (contentType?.startsWith("image/")) return "image";
  if (contentType === "application/pdf") return "pdf";
  const extension = url.split("?")[0].split("#")[0].toLowerCase().split(".").pop();
  if (extension === "pdf") return "pdf";
  return extension && ["jpg", "jpeg", "png", "webp", "gif"].includes(extension) ? "image" : "other";
}

type SnapshotItem = {
  title: string;
  subtitle?: string;
  detail?: string;
  /** Arquivo do item: miniatura e "Abrir arquivo" quando há URL, "Arquivo indisponível" quando não há. */
  file?: { url: string | null; contentType: string | null };
  /** Status do documento exibido como badge colorido, nas mesmas cores do DocumentsOverview. */
  status?: { tone: string };
};

/** Mesmas cores do formatDocumentStatus (components/documents-overview.tsx); RECEBIDO_VIA_LINK vem da coleta. */
const SNAPSHOT_STATUS_TONES: Record<string, string> = {
  APROVADO: "border-emerald-200 bg-emerald-50 text-emerald-700",
  AGUARDANDO_ANALISE: "border-amber-200 bg-amber-50 text-amber-700",
  REPROVADO_ILEGIVEL: "border-rose-200 bg-rose-50 text-rose-700",
  REPROVADO_POR_DADOS_INVALIDOS: "border-rose-200 bg-rose-50 text-rose-700",
  RECEBIDO_VIA_LINK: "border-sky-200 bg-sky-50 text-sky-700",
};

function snapshotDocumentStatus(status: string) {
  const label = status === "RECEBIDO_VIA_LINK" ? "Recebido via link" : formatDocumentStatusLabel(status);
  return {
    subtitle: label === status ? formatSnapshotLabel(status) : label,
    status: { tone: SNAPSHOT_STATUS_TONES[status] ?? "border-slate-200 bg-slate-50 text-slate-600" },
  };
}

/**
 * As URLs assinadas vêm da consulta da coleta (GET .../coleta-documentos), que devolve os itens de
 * documentSnapshotJson na mesma ordem, com a prévia do storage. Sem essa consulta, mantém a referência em texto.
 */
function parseDocumentsSnapshot(value?: string | null, files?: ColetaDocumentosState["documents"]): SnapshotItem[] {
  const parsed = parseSnapshot(value);
  const items = Array.isArray(parsed) ? parsed : [];
  return items.map((item, index) => {
    const record = toRecord(item);
    const rawKind = pickText(record, "kind");
    const kind = pickText(record, "kind", "type", "name", "formattedDocumentName") || `Documento ${index + 1}`;
    const rawStatus = pickText(record, "status");
    const statusInfo = rawStatus ? snapshotDocumentStatus(rawStatus) : { subtitle: "Status não informado" };
    const reference = pickText(record, "reference", "fileName", "filename", "url", "fileUrl", "downloadUrl");
    const match = files?.[index];

    if (files && reference) {
      return {
        title: formatSnapshotLabel(kind),
        ...statusInfo,
        file: match && match.kind === rawKind ? { url: match.previewUrl, contentType: match.contentType } : { url: null, contentType: null },
      };
    }

    return {
      title: formatSnapshotLabel(kind),
      ...statusInfo,
      detail: reference ? `Referência: ${reference}` : undefined,
    };
  });
}

function livenessSnapshotItems(images?: ColetaDocumentosState["documents"]): SnapshotItem[] {
  return (images ?? []).map((image) => ({
    title: image.label,
    subtitle: image.receivedAt ? `Prova de vida (BigDataCorp) · ${formatColetaDateTime(image.receivedAt)}` : "Prova de vida (BigDataCorp)",
    file: { url: image.previewUrl, contentType: image.contentType },
  }));
}

function parseRepresentativesSnapshot(value?: string | null): SnapshotItem[] {
  const parsed = parseSnapshot(value);
  const items = Array.isArray(parsed) ? parsed : [];
  return items.map((item, index) => {
    const record = toRecord(item);
    const name = pickText(record, "name", "nome", "fullName") || `Representante ${index + 1}`;
    const document = pickText(record, "taxNumber", "cpf", "cnpj", "document");
    const email = pickText(record, "email");
    const phone = pickText(record, "phoneNumber", "telefone", "phone");

    return {
      title: name,
      subtitle: document ? `Documento: ${document}` : undefined,
      detail: [email, phone].filter(Boolean).join(" · ") || undefined,
    };
  });
}

function parseProviderResponseSnapshot(value?: string | null): SnapshotItem[] {
  const parsed = parseSnapshot(value);
  const record = toRecord(parsed);
  if (!Object.keys(record).length) return [];

  const status = pickText(record, "status", "code") || "Retorno recebido";
  const message = pickText(record, "message", "mensagem", "description");
  const request = toRecord(record.request);
  const requestAmount = pickText(request, "amount", "valor");
  const requestName = pickText(request, "name", "nome");

  return [
    {
      title: formatSnapshotLabel(status),
      subtitle: message ?? undefined,
      detail: [requestName && `Cliente: ${requestName}`, requestAmount && `Valor: ${requestAmount}`].filter(Boolean).join(" · ") || undefined,
    },
  ];
}

function parseSnapshot(value?: string | null): unknown {
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function toRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function pickText(record: Record<string, unknown>, ...keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value;
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return null;
}

function formatSnapshotLabel(value: string) {
  return value
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    .replace(/(^|\s)\S/g, (match) => match.toUpperCase());
}

function toNumber(value: unknown) {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value === "string") {
    const parsed = Number(value.replace(/\./g, "").replace(",", "."));
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

function formatDate(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("pt-BR").format(date);
}

function formatDateTime(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
