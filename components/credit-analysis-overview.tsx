"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Banknote, CheckCircle2, Clock3, CreditCard, ShieldCheck, XCircle } from "lucide-react";

import { CartaCreditoAdminActions } from "@/components/carta-credito-admin-actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatSlaDuration, formatCurrency, formatPercent, getCreditTimeline, type CreditProposal } from "@/lib/credit-proposals";
import { getCreditAnalysisStorageKey, type CreditAnalysisResult } from "@/lib/credit-analysis";

export function CreditAnalysisOverview({ proposal, compact = false, showRiskDossier = true, showDecision = true }: { proposal: CreditProposal; compact?: boolean; showRiskDossier?: boolean; showDecision?: boolean }) {
  if (compact) return <CompactCreditAnalysis proposal={proposal} />;
  return <FullCreditAnalysis proposal={proposal} showRiskDossier={showRiskDossier} showDecision={showDecision} />;
}

function FullCreditAnalysis({ proposal, showRiskDossier, showDecision }: { proposal: CreditProposal; showRiskDossier: boolean; showDecision: boolean }) {
  return (
    <div className="space-y-5">
      <InfoPanel title="Dados da proposta" icon={<CreditCard className="size-4" />}>
        <div className="space-y-5">
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(320px,.65fr)]">
            <Details entries={[
              ["Cliente", proposal.customerName],
              ["CPF/CNPJ", proposal.taxNumber],
              ["E-mail", proposal.email],
              ["Produto", proposal.product],
              ["Canal de captação", proposal.channel],
              ["Origem do lead", proposal.leadSource],
            ]} />
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
              <Metric label="Status" value={proposal.stage} />
              <Metric label="Analista" value={proposal.analyst} />
              <Metric label="SLA" value={formatSlaDuration(proposal.slaMinutes)} />
            </div>
          </div>

          <div className="border-t pt-5">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-black text-slate-950">
              <span className="text-[var(--brand-accent)]"><Banknote className="size-4" /></span>
              Condições do empréstimo
            </h3>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              <Metric label="Valor solicitado" value={formatCurrency(proposal.requestedAmount)} />
              <Metric label="Valor aprovado" value={proposal.approvedAmount ? formatCurrency(proposal.approvedAmount) : "Em análise"} />
              <Metric label="CET anual" value={proposal.cetAnnual ? formatPercent(proposal.cetAnnual) : "—"} />
              <Metric label="Taxa mensal" value={proposal.rate ? formatPercent(proposal.rate) : "—"} />
              <Metric label="Parcelas" value={proposal.monthlyInstallment ? `${proposal.installments}x de ${formatCurrency(proposal.monthlyInstallment)}` : (proposal.installments ? `${proposal.installments}x` : "—")} />
              <Metric label="Total a pagar" value={proposal.totalToPay ? formatCurrency(proposal.totalToPay) : "—"} />
            </div>
          </div>
        </div>
      </InfoPanel>

      {showRiskDossier ? <RiskDossier proposal={proposal} /> : null}

      {showDecision ? <DecisionPanel proposal={proposal} /> : null}
      <HistoryPanel proposal={proposal} />
    </div>
  );
}

function CompactCreditAnalysis({ proposal }: { proposal: CreditProposal }) {
  return (
    <div className="credit-ui space-y-4 pt-5">
      <Card className="credit-panel overflow-hidden py-0">
        <CardHeader className="credit-panel-header border-b">
          <CardTitle className="flex items-center gap-2 text-base text-slate-950">
            <span className="credit-icon"><ShieldCheck className="size-4" /></span>
            Análise de crédito
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5 p-4">
          <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_260px]">
            <LiveRiskHeadline proposalId={proposal.id} />
            <div className="rounded-md border bg-white p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Captação</p>
              <p className="mt-2 text-lg font-semibold text-slate-950">{proposal.channel}</p>
              <p className="mt-1 text-sm text-slate-500">{proposal.deviceLocation} · {proposal.device}</p>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-4">
            <Metric label="Solicitado" value={formatCurrency(proposal.requestedAmount)} />
            <Metric label="Aprovado" value={proposal.approvedAmount ? formatCurrency(proposal.approvedAmount) : "Em análise"} />
            <Metric label="Taxa mensal" value={proposal.rate ? formatPercent(proposal.rate) : "—"} />
            <Metric label="Parcelas" value={(proposal.installments ? `${proposal.installments}x` : "—")} />
          </div>

          <CreditRiskSignals proposalId={proposal.id} compact />
        </CardContent>
      </Card>
    </div>
  );
}

function RiskDossier({ proposal }: { proposal: CreditProposal }) {
  return (
    <Card className="credit-panel overflow-hidden py-0">
      <CardHeader className="credit-panel-header border-b">
        <CardTitle className="flex items-center gap-2 text-base text-slate-950">
          <span className="credit-icon"><ShieldCheck className="size-4" /></span>
          Análise de crédito x risco
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5 p-4">
        <CreditRiskSignals proposalId={proposal.id} />
      </CardContent>
    </Card>
  );
}

function DecisionPanel({ proposal }: { proposal: CreditProposal }) {
  const canReview = proposal.status === "manual_review" || proposal.status === "pending_documents" || proposal.status === "automatic_review";

  return (
    <Card className="credit-panel overflow-hidden py-0">
      <CardHeader className="credit-panel-header border-b">
        <CardTitle className="flex items-center gap-2 text-base text-slate-950">
          <span className="credit-icon"><CheckCircle2 className="size-4" /></span>
          Decisão
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 p-4">
        <CartaCreditoAdminActions id={proposal.id} canReview={canReview} creditAnalysisRequired />
        <DecisionState tone="yellow" icon={<Clock3 className="size-4" />} label="Pendenciar instrução ao cliente" detail="Em breve" />
        <DecisionState tone="purple" icon={<Banknote className="size-4" />} label="Contraproposta" detail="Em breve" />
        <DecisionState tone="red" icon={<XCircle className="size-4" />} label="Reprovar com motivo" detail="Em breve" />
        <p className="rounded-md border bg-slate-50 p-3 text-xs leading-5 text-slate-600">{proposal.decisionReason}</p>
      </CardContent>
    </Card>
  );
}

function HistoryPanel({ proposal }: { proposal: CreditProposal }) {
  return (
    <Card className="credit-panel overflow-hidden py-0">
      <CardHeader className="credit-panel-header border-b">
        <CardTitle className="flex items-center gap-2 text-base text-slate-950">
          <span className="credit-icon"><Clock3 className="size-4" /></span>
          Histórico
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 p-4">
        {getCreditTimeline(proposal).map((item) => (
          <div key={`${item.time}-${item.title}`} className="flex gap-3 text-sm">
            <span className="mt-1 size-2 rounded-full bg-[var(--brand-accent)]" />
            <div>
              <p className="font-semibold text-slate-900">{item.title}</p>
              <p className="text-xs text-slate-500">{item.time}</p>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function InfoPanel({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <Card className="credit-panel overflow-hidden py-0">
      <CardHeader className="credit-panel-header border-b">
        <CardTitle className="flex items-center gap-2 text-base text-slate-950">
          <span className="credit-icon">{icon}</span>
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4">{children}</CardContent>
    </Card>
  );
}

function Details({ entries }: { entries: Array<[string, string]> }) {
  return (
    <dl className="grid gap-3">
      {entries.map(([label, value]) => (
        <div key={label}>
          <dt className="data-label">{label}</dt>
          <dd className="data-value break-words">{value}</dd>
        </div>
      ))}
    </dl>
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

function useCreditAnalysis(proposalId: string) {
  const [analysis, setAnalysis] = useState<CreditAnalysisResult | null>(null);
  const storageKey = getCreditAnalysisStorageKey(proposalId);

  useEffect(() => {
    const loadStored = () => {
      const stored = window.sessionStorage.getItem(storageKey);
      if (!stored) return;
      try {
        setAnalysis(JSON.parse(stored) as CreditAnalysisResult);
      } catch {
        window.sessionStorage.removeItem(storageKey);
      }
    };
    const handleCompleted = (event: Event) => {
      const detail = (event as CustomEvent<{ proposalId: string; analysis: CreditAnalysisResult }>).detail;
      if (detail?.proposalId === proposalId) setAnalysis(detail.analysis);
    };

    loadStored();
    window.addEventListener("credit-analysis-completed", handleCompleted);
    return () => window.removeEventListener("credit-analysis-completed", handleCompleted);
  }, [proposalId, storageKey]);

  return analysis;
}

function LiveRiskHeadline({ proposalId }: { proposalId: string }) {
  const analysis = useCreditAnalysis(proposalId);
  const risk = analysis?.summary?.financialRisk;
  if (!analysis || !risk) {
    return (
      <div className="rounded-md border border-dashed border-slate-300 bg-white p-4">
        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Score BigDataCorp</p>
        <p className="mt-2 text-sm font-semibold text-slate-700">Execute a análise oficial para carregar os dados de risco.</p>
      </div>
    );
  }

  return (
    <div className="rounded-md border border-slate-200 bg-white p-4">
      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Score de risco financeiro · BigDataCorp</p>
      <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
        <strong className="text-3xl font-semibold text-slate-950">{risk.score ?? "—"}</strong>
        <span className="text-sm font-semibold text-slate-600">Nível {risk.level ?? "—"} · {analysis.status === "PARTIAL" ? "parcial" : "retornado"}</span>
      </div>
    </div>
  );
}

function CreditRiskSignals({ proposalId, compact = false }: { proposalId: string; compact?: boolean }) {
  const analysis = useCreditAnalysis(proposalId);
  const summary = analysis?.summary;
  if (!analysis || !summary) {
    return (
      <div className="rounded-md border border-dashed border-slate-300 bg-white p-4 text-sm font-semibold leading-6 text-slate-500">
        Os indicadores oficiais de risco financeiro e KYC aparecerão após executar a análise da proposta.
      </div>
    );
  }

  const risk = summary.financialRisk;
  const kyc = summary.kyc;
  const onCollection = risk?.currentlyOnCollection ?? summary.collections?.currentlyOnCollection;
  const collectionCount = risk?.last365DaysCollectionOccurrences ?? summary.collections?.last365DaysOccurrences;
  const signals: Array<[string, string]> = [
    ["Cobrança ativa", formatBoolean(onCollection)],
    ["Ocorrências de cobrança · 365 dias", formatOptional(collectionCount)],
    ["Renda estimada", risk?.estimatedIncomeRange ?? "Não informado"],
    ["Patrimônio estimado", risk?.totalAssets ?? "Não informado"],
    ["Emprego atual", formatBoolean(risk?.currentlyEmployed)],
    ["Sócio de empresa atualmente", formatBoolean(risk?.currentlyOwner)],
    ["PEP atualmente", formatBoolean(kyc?.currentlyPep)],
    ["Sanção atualmente", formatBoolean(kyc?.currentlySanctioned)],
    ["Sanção anterior", formatBoolean(kyc?.previouslySanctioned)],
    ["Ocorrências PEP · 12 meses", formatOptional(kyc?.lastYearPepOccurrences)],
    ["Sanções · 365 dias", formatOptional(kyc?.last365DaysSanctions)],
  ];

  return (
    <div className="space-y-4">
      {risk?.score != null && (
        <div className="rounded-md border bg-white p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-slate-800">Score de risco financeiro</p>
            <p className="text-sm font-black tabular-nums text-slate-950">{risk.score} <span className="font-semibold text-slate-500">/ 1000</span></p>
          </div>
          <div className="mt-3 h-3 overflow-hidden rounded-sm bg-slate-100" role="meter" aria-label="Score de risco financeiro" aria-valuemin={0} aria-valuemax={1000} aria-valuenow={Math.max(0, Math.min(1000, risk.score))}>
            <div className="h-full rounded-sm bg-[var(--brand-accent)]" style={{ width: `${Math.max(0, Math.min(100, risk.score / 10))}%` }} />
          </div>
          <p className="mt-2 text-xs font-semibold text-slate-500">Nível BigDataCorp: {risk.level ?? "Não informado"}</p>
        </div>
      )}

      <div className={`grid gap-3 ${compact ? "md:grid-cols-2" : "md:grid-cols-2 xl:grid-cols-3"}`}>
        {signals.map(([label, value]) => <Signal key={label} label={label} value={value} />)}
      </div>
      {analysis.status === "PARTIAL" && (
        <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs font-semibold leading-5 text-amber-900">
          Análise parcial: um dos datasets solicitados não retornou dados válidos. Campos ausentes são exibidos como não informados.
        </p>
      )}
    </div>
  );
}

function Signal({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border bg-white p-3 shadow-sm">
      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-sm font-semibold text-slate-950">{value}</p>
    </div>
  );
}

function formatBoolean(value?: boolean | null) {
  if (value == null) return "Não informado";
  return value ? "Sim" : "Não";
}

function formatOptional(value?: number | string | null) {
  return value == null ? "Não informado" : String(value);
}

function DecisionState({ tone, icon, label, detail }: { tone: "yellow" | "purple" | "red"; icon: ReactNode; label: string; detail: string }) {
  const className = {
    yellow: "border-amber-200 bg-amber-50 text-amber-950",
    purple: "border-violet-200 bg-violet-50 text-violet-950",
    red: "border-red-200 bg-red-50 text-red-900",
  }[tone];

  return (
    <div className={`flex min-h-10 w-full items-center justify-between gap-3 rounded-md border px-4 py-2 text-sm font-bold shadow-sm ${className}`}>
      <span className="inline-flex min-w-0 items-center gap-2">
        {icon}
        <span className="truncate">{label}</span>
      </span>
      <span className="shrink-0 text-[10px] font-black uppercase tracking-wide opacity-70">{detail}</span>
    </div>
  );
}
