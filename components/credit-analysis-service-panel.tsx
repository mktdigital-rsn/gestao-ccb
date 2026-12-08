"use client";

import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  BadgeCheck,
  BadgeX,
  Banknote,
  BriefcaseBusiness,
  Database,
  Gauge,
  Landmark,
  Loader2,
  RefreshCw,
  Scale,
  ScanFace,
  ShieldCheck,
  Users,
} from "lucide-react";

import { findNestedArray, findNestedRecord, getCreditAnalysisStorageKey, getLegacyCreditAnalysisStorageKey, type CreditAnalysisResult } from "@/lib/credit-analysis";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

type AnalysisTarget = { proposalId: string | number; userId?: never } | { userId: string | number; proposalId?: never };

export function CreditAnalysisServicePanel(props: AnalysisTarget & { compact?: boolean }) {
  const target = props.userId != null ? `users/${props.userId}` : `carta-credito/${props.proposalId}`;
  return <AnalysisServicePanel key={target} {...props} />;
}

function AnalysisServicePanel({ proposalId, userId, compact = false }: AnalysisTarget & { compact?: boolean }) {
  const storageKey = userId != null ? `credit-analysis:user:${userId}` : getCreditAnalysisStorageKey(proposalId!);
  const endpoint = `/api/admin/${userId != null ? `users/${encodeURIComponent(String(userId))}` : `carta-credito/${encodeURIComponent(String(proposalId))}`}/analise-credito`;
  const [analysis, setAnalysis] = useState<CreditAnalysisResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<{ title: string; detail?: string } | null>(null);

  const summary = buildEffectiveSummary(analysis);
  const risk = summary?.financialRisk;
  const kyc = summary?.kyc;
  const collections = summary?.collections;
  const indebtedness = summary?.indebtedness;
  const familyRisk = summary?.familyFinancialRisk;
  const financialData = summary?.financialData;
  const demographicData = summary?.demographicData ?? [];
  const lawsuits = summary?.lawsuitsDistribution;
  const socialAssistance = summary?.socialAssistance;
  const sites = summary?.sites;
  const indicators = normalizeObjectiveIndicators(summary?.objectiveIndicators);
  const problemIndicators = indicators.filter(indicaProblema);
  const identityBlocks = buildIdentityBlocks(analysis);
  const scoreTone = getScoreTone(risk?.score);
  const familyScoreTone = getScoreTone(familyRisk?.score);
  const runIdRef = useRef(0);

  useEffect(() => {
    const controller = new AbortController();
    const loadId = ++runIdRef.current;
    async function loadAnalysis() {
      try {
        const response = await fetch(endpoint, { signal: controller.signal, cache: "no-store" });
        if (!response.ok) {
          const payload = await response.json().catch(() => null);
          throw new Error(payload?.message || "Não foi possível carregar a análise anterior. Tente novamente.");
        }
        const result = response.status === 204 ? null : await response.json();
        if (runIdRef.current !== loadId) return;
        // Older runs were only stored in this browser session.
        let restored = result as CreditAnalysisResult | null;
        if (!restored) {
          try {
            const stored = window.sessionStorage.getItem(storageKey);
            if (stored) restored = JSON.parse(stored) as CreditAnalysisResult;
          } catch { /* Session storage may be unavailable. */ }
        }
        setAnalysis(restored);
        if (restored) {
          try { window.sessionStorage.setItem(storageKey, JSON.stringify(restored)); } catch { /* Optional browser cache. */ }
        }
        if (restored && proposalId != null) {
          window.dispatchEvent(new CustomEvent("credit-analysis-completed", { detail: { proposalId: String(proposalId), analysis: restored } }));
        }
      } catch (cause) {
        if (!controller.signal.aborted && runIdRef.current === loadId) {
          setError({ title: "Não foi possível carregar a análise", detail: cause instanceof Error ? cause.message : undefined });
        }
      } finally {
        if (runIdRef.current === loadId) setLoading(false);
      }
    }
    void loadAnalysis();
    return () => {
      controller.abort();
      runIdRef.current += 1;
    };
  }, [endpoint, storageKey, proposalId]);

  async function runAnalysis() {
    if (pending || loading) return;
    const runId = ++runIdRef.current;
    setPending(true);
    setError(null);
    try {
      const response = await fetch(endpoint, { method: "POST" });
      const payload = await response.json().catch(() => null);
      if (runIdRef.current !== runId) return;
      if (!response.ok) {
        setError(getErrorMessage(response.status, payload?.message));
        return;
      }
      if (!payload || typeof payload !== "object" || !payload.status) {
        throw new Error("O serviço retornou uma análise inválida. Tente novamente.");
      }
      setAnalysis(payload as CreditAnalysisResult);
      try {
        window.sessionStorage.setItem(storageKey, JSON.stringify(payload));
        if (proposalId != null) window.sessionStorage.removeItem(getLegacyCreditAnalysisStorageKey(proposalId));
      } catch { /* The result is also persisted by the server. */ }
      if (proposalId != null) {
        window.dispatchEvent(new CustomEvent("credit-analysis-completed", { detail: { proposalId: String(proposalId), analysis: payload } }));
      }
    } catch (cause) {
      if (runIdRef.current === runId) {
        setError({ title: "Não foi possível concluir a análise", detail: cause instanceof Error ? cause.message : "Tente novamente." });
      }
    } finally {
      if (runIdRef.current === runId) setPending(false);
    }
  }

  return (
    <div id={compact ? undefined : "analise-credito"} className={`${compact ? "space-y-3" : "space-y-5"} scroll-mt-6`}>
      <div className={`flex flex-col gap-3 rounded-md border border-orange-100 bg-orange-50 ${compact ? "p-3" : "p-4 sm:flex-row sm:items-center sm:justify-between"}`}>
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-xs font-black uppercase tracking-wide text-[var(--brand-accent)]">
            <Database className="size-4" />
            Análise de crédito
          </p>
          <p className={`${compact ? "mt-1 text-xs leading-5" : "mt-1 text-sm leading-6"} font-semibold text-slate-700`}>
            Consulta oficial com risco financeiro, KYC, documentoscopia e comparação facial.
          </p>
        </div>
        <Button
          type="button"
          disabled={pending || loading}
          onClick={runAnalysis}
          className={`${compact ? "w-full" : ""} h-10 rounded-md bg-[var(--brand-accent)] px-4 text-xs font-black uppercase tracking-wide text-white hover:bg-[var(--brand-accent)]/90`}
        >
          {pending || loading ? <Loader2 className="size-4 animate-spin" /> : analysis ? <RefreshCw className="size-4" /> : <ShieldCheck className="size-4" />}
          {loading ? "Carregando análise..." : pending ? "Analisando..." : analysis ? "Refazer análise" : "Fazer análise"}
        </Button>
      </div>

      {error && (
        <div className="flex gap-3 rounded-md border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-800">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <div>
            <p className="font-black">{error.title}</p>
            {error.detail && <p className="mt-1 text-xs font-semibold leading-5 text-red-700">{error.detail}</p>}
          </div>
        </div>
      )}

      {!analysis ? (
        <div className={`rounded-md border border-dashed border-slate-300 bg-white ${compact ? "p-3 text-xs leading-5" : "p-5 text-sm leading-6"} font-semibold text-slate-500`}>
          {loading ? "Buscando a última análise de crédito..." : error ? "A análise não está disponível no momento. Você pode tentar uma nova consulta pelo botão acima." : userId != null ? "Nenhuma análise disponível para este usuário. Clique em Fazer análise para consultar seus dados, mesmo sem solicitação de crédito." : "Faça a análise para consultar pontuação, restrições, endividamento e indicadores objetivos."}
        </div>
      ) : (
        <div className="space-y-4">
          <div className={`rounded-md border p-4 ${scoreTone.panel}`}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className={`rounded-md px-2 py-1 font-normal uppercase ${scoreTone.badge}`}>
                    {analysis.status ?? "STATUS NÃO INFORMADO"}
                  </Badge>
                  <Badge variant="outline" className="rounded-md border-slate-200 bg-white px-2 py-1 font-normal uppercase text-slate-700">
                    {formatProviderLabel(analysis.provider)}
                  </Badge>
                </div>
                <p className="mt-3 text-sm font-normal leading-6 text-slate-700">{analysis.message ?? "Consulta retornada sem mensagem do provedor."}</p>
                <p className="mt-1 text-xs font-bold uppercase tracking-wide text-slate-500">
                  {formatDocumentLabel(analysis.document)} · {analysis.personType ?? "Tipo não informado"}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs font-black uppercase tracking-wide text-slate-500">Pontuação</p>
                <p className={`mt-1 text-4xl font-normal tabular-nums ${scoreTone.text}`}>{risk?.score ?? "—"}</p>
                <p className="text-sm font-normal text-slate-600">Nível {risk?.level ?? "—"}</p>
              </div>
            </div>
          </div>

          <div className={`grid gap-3 ${compact ? "" : "lg:grid-cols-[minmax(0,1.15fr)_minmax(280px,.85fr)]"}`}>
            <ScorePanel title="Risco individual" icon={<Gauge className="size-4" />} score={risk?.score} level={risk?.level} tone={scoreTone} />
            <ScorePanel title="Risco familiar" icon={<Users className="size-4" />} score={familyRisk?.score} level={familyRisk?.level} tone={familyScoreTone} />
          </div>

          <div className={`grid gap-3 ${compact ? "" : "md:grid-cols-2 xl:grid-cols-3"}`}>
            <StatusMetric
              icon={<Gauge className="size-4" />}
              label="Risco financeiro · restrição"
              value={formatBooleanStatus(risk?.currentlyOnCollection)}
              positive={risk?.currentlyOnCollection == null ? null : !risk.currentlyOnCollection}
            />
            <StatusMetric
              icon={<Activity className="size-4" />}
              label="Cobranças · últimos 365 dias"
              value={collections?.last365DaysOccurrences == null ? "Não informado" : `${collections.last365DaysOccurrences} ocorrência(s)`}
              positive={collections?.currentlyOnCollection == null ? null : !collections.currentlyOnCollection}
            />
            <StatusMetric
              icon={<ShieldCheck className="size-4" />}
              label="Endividamento"
              value={indebtedness?.likelyInDebt == null ? "Não consultado" : indebtedness.likelyInDebt ? "Indício de dívida" : "Sem indício relevante"}
              positive={indebtedness?.likelyInDebt == null ? null : !indebtedness.likelyInDebt}
            />
            <StatusMetric
              icon={<BriefcaseBusiness className="size-4" />}
              label="Emprego atual"
              value={formatBooleanStatus(risk?.currentlyEmployed)}
              positive={risk?.currentlyEmployed ?? null}
            />
            <StatusMetric
              icon={<ShieldCheck className="size-4" />}
              label="Pessoa politicamente exposta"
              value={formatBooleanStatus(kyc?.currentlyPep)}
              positive={kyc?.currentlyPep == null ? null : !kyc.currentlyPep}
            />
            <StatusMetric
              icon={<AlertTriangle className="size-4" />}
              label="Sanção atual"
              value={formatBooleanStatus(kyc?.currentlySanctioned)}
              positive={kyc?.currentlySanctioned == null ? null : !kyc.currentlySanctioned}
            />
            <StatusMetric
              icon={<AlertTriangle className="size-4" />}
              label="Sanção anterior"
              value={formatBooleanStatus(kyc?.previouslySanctioned)}
              positive={kyc?.previouslySanctioned == null ? null : !kyc.previouslySanctioned}
            />
            {problemIndicators.map((indicator, index) => (
              <StatusMetric
                key={`problem-${indicator.code ?? indicator.label ?? index}`}
                icon={<Scale className="size-4" />}
                label={indicator.label ?? indicator.code ?? `Indicador ${index + 1}`}
                value={formatIndicatorValue(indicator.value ?? indicator.status ?? "Detectado")}
                positive={false}
              />
            ))}
          </div>

          <Section title="Documentoscopia, OCR e biometria" icon={<ScanFace className="size-4" />}>
            {identityBlocks.length ? (
              <div className="grid gap-3 lg:grid-cols-3">
                {identityBlocks.map((block) => (
                  <div key={block.title} className={`rounded-md border p-4 ${block.tone}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-black uppercase tracking-wide text-slate-500">{block.title}</p>
                        <p className="mt-1 text-sm font-normal leading-6 text-slate-950">{block.value}</p>
                      </div>
                      {block.score != null ? <span className="rounded-md border bg-white px-2 py-1 text-xs font-normal tabular-nums text-slate-700">{block.score}</span> : null}
                    </div>
                    {block.detail ? <p className="mt-2 text-sm font-normal leading-6 text-slate-600">{block.detail}</p> : null}
                    {block.items.length ? (
                      <div className="mt-3 grid gap-2">
                        {block.items.slice(0, 6).map(([label, value]) => (
                          <div key={`${block.title}-${label}`} className="flex items-start justify-between gap-3 rounded-md bg-white/80 px-3 py-2">
                            <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{formatDistributionLabel(label)}</span>
                            <span className="text-right text-xs font-normal text-slate-900">{formatUnknownValue(value)}</span>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-md border border-dashed border-slate-200 bg-slate-50 p-3 text-sm font-semibold leading-6 text-slate-500">
                A resposta atual não trouxe dados estruturados de documentoscopia, OCR ou comparação facial. Quando o backend enviar esses blocos, eles aparecerão aqui automaticamente.
              </p>
            )}
          </Section>

          <Section title="Risco financeiro" icon={<Banknote className="size-4" />}>
            <DetailGrid entries={[
              ["Renda estimada", risk?.estimatedIncomeRange],
              ["Patrimônio total", risk?.totalAssets],
              ["Sócio de empresa atualmente", formatBooleanStatus(risk?.currentlyOwner)],
              ["Recebe assistência", formatBooleanStatus(risk?.currentlyReceivingAssistance)],
              ["Início da ocupação", formatDate(risk?.lastOccupationStartDate)],
              ["Meses consecutivos em cobrança", formatOptional(risk?.currentConsecutiveCollectionMonths)],
            ]} />
          </Section>

          <Section title="Risco familiar" icon={<Users className="size-4" />}>
            {familyRisk ? (
              <>
                <DetailGrid entries={[
                  ["Membros mapeados", formatOptional(familyRisk.totalMembers)],
                  ["Membros empregados", formatOptional(familyRisk.totalCurrentlyEmployedMembers)],
                  ["Membros em cobrança", formatOptional(familyRisk.membersCurrentlyOnCollection)],
                  ["Cobranças familiares · 365 dias", formatOptional(familyRisk.last365DaysTotalCollectionOccurrences)],
                ]} />
                <DistributionGrid title="Distribuição por nível" distribution={familyRisk.riskLevelDistribution} />
                <DistributionGrid title="Nível por vínculo" distribution={familyRisk.riskLevelByRelationshipType} labelFormatter={formatRelationshipLabel} />
              </>
            ) : (
              <MissingBlockNotice label="risco familiar" />
            )}
          </Section>

          <Section title="Cobranças" icon={<Activity className="size-4" />}>
            <DetailGrid entries={[
              ["Em cobrança agora", formatBooleanStatus(collections?.currentlyOnCollection)],
              ["Ocorrências · 30 dias", formatOptional(collections?.last30DaysOccurrences)],
              ["Ocorrências · 90 dias", formatOptional(collections?.last90DaysOccurrences)],
              ["Ocorrências · 180 dias", formatOptional(collections?.last180DaysOccurrences)],
              ["Ocorrências · 365 dias", formatOptional(collections?.last365DaysOccurrences)],
              ["Meses com cobrança", formatOptional(collections?.totalCollectionMonths)],
              ["Sequência atual", formatOptional(collections?.currentConsecutiveCollectionMonths)],
              ["Maior sequência", formatOptional(collections?.maxConsecutiveCollectionMonths)],
              ["Origens totais", formatOptional(collections?.collectionOrigins)],
              ["Primeira cobrança", formatDate(collections?.firstCollectionDate)],
              ["Última cobrança", formatDate(collections?.lastCollectionDate)],
              ["Origens · 365 dias", formatOptional(collections?.last365DaysOrigins)],
            ]} />
          </Section>

          <Section title="KYC, sanções e política" icon={<ShieldCheck className="size-4" />}>
            <DetailGrid entries={[
              ["PEP atual", formatBooleanStatus(kyc?.currentlyPep)],
              ["PEP · 12 meses", formatOptional(kyc?.lastYearPepOccurrences)],
              ["PEP · 3 anos", formatOptional(kyc?.last3YearsPepOccurrences)],
              ["PEP · 5 anos", formatOptional(kyc?.last5YearsPepOccurrences)],
              ["Sanção atual", formatBooleanStatus(kyc?.currentlySanctioned)],
              ["Sanção anterior", formatBooleanStatus(kyc?.previouslySanctioned)],
              ["Sanções · 30 dias", formatOptional(kyc?.last30DaysSanctions)],
              ["Sanções · 365 dias", formatOptional(kyc?.last365DaysSanctions)],
              ["Primeira sanção", formatDate(kyc?.firstSanctionDate)],
              ["Última sanção", formatDate(kyc?.lastSanctionDate)],
              ["Doador eleitoral atual", formatBooleanStatus(kyc?.currentlyElectoralDonor)],
              ["Doador eleitoral histórico", formatBooleanStatus(kyc?.historicalElectoralDonor)],
              ["Doações eleitorais", formatOptional(kyc?.totalElectoralDonations)],
              ["Valor doado", formatCurrencyLike(kyc?.totalElectoralDonationAmount)],
            ]} />
          </Section>

          <Section title="Dados financeiros e demográficos" icon={<Landmark className="size-4" />}>
            {!financialData && !demographicData.length ? <MissingBlockNotice label="dados financeiros e demográficos" /> : null}
            <DetailGrid entries={[
              ["Patrimônio consolidado", financialData?.totalAssets],
              ["Declarações de IR", formatOptional(financialData?.taxReturnsCount)],
              ["Última atualização", formatDate(financialData?.lastUpdateDate)],
            ]} />
            <DistributionGrid title="Estimativas de renda por fonte" distribution={financialData?.incomeEstimates} />
            {demographicData.length ? (
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {demographicData.map((item, index) => (
                  <div key={`${item.dataOrigin ?? "origin"}-${index}`} className="rounded-md border border-slate-200 bg-slate-50 p-3">
                    <p className="text-xs font-black uppercase tracking-wide text-slate-500">{item.dataOrigin ?? `Origem ${index + 1}`}</p>
                    <p className="mt-2 text-sm font-normal text-slate-950">{item.estimatedIncomeRange ?? "Renda não informada"}</p>
                    <p className="mt-1 text-xs font-normal leading-5 text-slate-600">{item.estimatedInstructionLevel ?? "Escolaridade não informada"}</p>
                    <p className="mt-1 text-xs font-normal text-slate-500">{item.dataAggregationLevel ?? "Agregação não informada"} · Classe {item.socialClass ?? "—"}</p>
                  </div>
                ))}
              </div>
            ) : null}
          </Section>

          <Section title="Processos, presença digital e assistência" icon={<Scale className="size-4" />}>
            {!lawsuits && !sites && !socialAssistance ? <MissingBlockNotice label="processos, presença digital e assistência" /> : null}
            <DetailGrid entries={[
              ["Total de processos", formatOptional(lawsuits?.totalLawsuits)],
              ["Sites totais", formatOptional(sites?.totalSites)],
              ["Sites ativos", formatOptional(sites?.activeSites)],
              ["Domínios associados", formatOptional(sites?.totalDomains)],
              ["Entidades associadas", formatOptional(sites?.associatedEntities)],
              ["Recebe assistência social", formatBooleanStatus(socialAssistance?.receivingAssistance)],
              ["Assistências totais", formatOptional(socialAssistance?.totalAssistances)],
              ["Assistências ativas", formatOptional(socialAssistance?.totalActiveAssistances)],
              ["Valor recebido", formatCurrencyLike(socialAssistance?.totalAmountReceived)],
              ["Parcelas recebidas", formatOptional(socialAssistance?.totalInstallmentsReceived)],
            ]} />
            <DistributionGrid title="Processos por status" distribution={lawsuits?.statusDistribution} />
            <DistributionGrid title="Processos por tribunal/UF" distribution={mergeDistributions(lawsuits?.courtNameDistribution, lawsuits?.stateDistribution)} />
            <DistributionGrid title="Tipos de processo" distribution={lawsuits?.typeDistribution} />
          </Section>

          <Section title="Indicadores objetivos" icon={<BadgeCheck className="size-4" />}>
            {indicators.length ? (
              <div className="grid gap-3 md:grid-cols-2">
                {indicators.map((indicator, index) => (
                  <div key={`${indicator.code ?? indicator.label ?? "indicator"}-${index}`} className="rounded-md border border-slate-200 bg-slate-50 p-3">
                    <p className="text-xs font-black uppercase tracking-wide text-slate-500">{indicator.label ?? indicator.code ?? `Indicador ${index + 1}`}</p>
                    <p className="mt-1 text-sm font-normal text-slate-950">{formatIndicatorValue(indicator.value ?? indicator.status ?? "—")}</p>
                    {indicator.message && <p className="mt-1 text-xs leading-5 text-slate-500">{indicator.message}</p>}
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-md border border-dashed border-slate-200 bg-slate-50 p-3 text-sm font-semibold text-slate-500">
                Nenhum indicador objetivo retornado pelo serviço.
              </p>
            )}
          </Section>
        </div>
      )}
    </div>
  );
}

function ScorePanel({ title, icon, score, level, tone }: { title: string; icon: ReactNode; score?: number | null; level?: string | null; tone: ReturnType<typeof getScoreTone> }) {
  const scoreValue = clampScore(score);
  return (
    <div className={`rounded-md border p-4 shadow-sm ${tone.panel}`}>
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm font-black text-slate-950">{icon}{title}</p>
        <Badge variant="outline" className={`rounded-md px-2 py-1 font-normal uppercase ${tone.badge}`}>Nível {level ?? "—"}</Badge>
      </div>
      <div className="mt-4 flex items-end justify-between gap-3">
        <p className={`text-4xl font-normal tabular-nums ${tone.text}`}>{score ?? "—"}</p>
        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">0 a 1000</p>
      </div>
      <div className="mt-3 h-3 overflow-hidden rounded-sm bg-white/80" role="meter" aria-label={title} aria-valuemin={0} aria-valuemax={1000} aria-valuenow={scoreValue}>
        <div className={`h-full rounded-sm ${scoreValue >= 700 ? "bg-emerald-500" : scoreValue >= 500 ? "bg-amber-500" : "bg-red-500"}`} style={{ width: `${scoreValue / 10}%` }} />
      </div>
    </div>
  );
}

function Section({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <div className="rounded-md border bg-white p-4 shadow-sm">
      <h3 className="flex items-center gap-2 text-sm font-black text-slate-950">
        <span className="inline-flex size-8 items-center justify-center rounded-md bg-orange-50 text-[var(--brand-accent)]">{icon}</span>
        {title}
      </h3>
      <div className="mt-4">{children}</div>
    </div>
  );
}

function MissingBlockNotice({ label }: { label: string }) {
  return (
    <p className="mb-3 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs font-normal leading-5 text-amber-900">
      A API não retornou o bloco de {label} nesta execução. Quando esse bloco vier no payload, a tela preenche estes campos automaticamente.
    </p>
  );
}

function DetailGrid({ entries }: { entries: Array<[string, string | number | null | undefined]> }) {
  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {entries.map(([label, value]) => (
        <div key={label} className="rounded-md border border-slate-200 bg-slate-50 p-3">
          <p className="text-xs font-black uppercase tracking-wide text-slate-500">{label}</p>
          <p className="mt-1 break-words text-sm font-normal text-slate-950">{value == null || value === "" ? "Não informado" : value}</p>
        </div>
      ))}
    </div>
  );
}

function DistributionGrid({ title, distribution, labelFormatter = formatDistributionLabel }: { title: string; distribution?: Record<string, string | number | null | undefined> | null; labelFormatter?: (value: string) => string }) {
  const entries = Object.entries(distribution ?? {}).filter(([, value]) => value != null && value !== "");
  if (!entries.length) return null;
  return (
    <div className="mt-4">
      <p className="text-xs font-black uppercase tracking-wide text-slate-500">{title}</p>
      <div className="mt-2 grid gap-2 md:grid-cols-2 xl:grid-cols-4">
        {entries.map(([label, value]) => (
          <div key={`${title}-${label}`} className="flex items-center justify-between gap-3 rounded-md border border-slate-200 bg-white px-3 py-2">
            <span className="text-xs font-bold text-slate-600">{labelFormatter(label)}</span>
            <span className="text-sm font-normal text-slate-950">{value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function StatusMetric({ icon, label, value, positive }: { icon: ReactNode; label: string; value: string; positive: boolean | null }) {
  const tone = positive === null ? "neutral" : positive ? "positive" : "negative";
  return (
    <div className={`rounded-md border p-4 shadow-sm ${tone === "positive" ? "border-emerald-100 bg-white" : tone === "negative" ? "border-red-200 bg-red-50" : "border-slate-200 bg-white"}`}>
      <div className={`inline-flex size-8 items-center justify-center rounded-md ${tone === "positive" ? "bg-emerald-50 text-emerald-700" : tone === "negative" ? "bg-white text-red-700" : "bg-slate-100 text-slate-600"}`}>
        {tone === "negative" ? <BadgeX className="size-4" /> : icon}
      </div>
      <p className="mt-3 text-xs font-black uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-1 text-sm font-normal ${tone === "positive" ? "text-emerald-800" : tone === "negative" ? "text-red-800" : "text-slate-800"}`}>{value}</p>
    </div>
  );
}

function formatBooleanStatus(value?: boolean | null) {
  return value == null ? "Não informado" : value ? "Sim" : "Não";
}

function formatOptional(value?: number | string | null) {
  return value == null || value === "" ? "Não informado" : String(value);
}

function getScoreTone(score?: number | null) {
  if (score === null || score === undefined) return { panel: "border-slate-200 bg-slate-50", badge: "border-slate-200 bg-white text-slate-700", text: "text-slate-950" };
  if (score >= 700) return { panel: "border-emerald-200 bg-emerald-50", badge: "border-emerald-200 bg-white text-emerald-700", text: "text-emerald-700" };
  if (score >= 500) return { panel: "border-amber-200 bg-amber-50", badge: "border-amber-200 bg-white text-amber-700", text: "text-amber-700" };
  return { panel: "border-red-200 bg-red-50", badge: "border-red-200 bg-white text-red-700", text: "text-red-700" };
}

function getErrorMessage(status: number, backendMessage?: string) {
  const messages: Record<number, { title: string; detail?: string }> = {
    401: { title: "Sessão expirada. Entre novamente." },
    403: { title: "Seu usuário não tem permissão de administrador para essa análise." },
    404: { title: backendMessage ?? "Usuário ou solicitação de crédito não encontrado." },
    422: { title: backendMessage ?? "Tipo de documento ainda não suportado pelo serviço de análise." },
    502: { title: "Serviço de análise indisponível ou falha de comunicação." },
    503: {
      title: backendMessage ?? "Serviço de análise de crédito temporariamente indisponível.",
    },
  };
  return messages[status] ?? { title: backendMessage ?? "Não foi possível fazer a análise de crédito." };
}

function formatDocumentLabel(value?: string | null) {
  if (!value) return "Documento não informado";
  const digits = value.replace(/\D/g, "");
  if (digits.length === 11) return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  if (digits.length === 14) return digits.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
  return value;
}

function formatProviderLabel(value?: string | null) {
  if (!value) return "Provedor não informado";
  if (value === "BIGDATACORP") return "Big Data Corp";
  return value;
}

function formatIndicatorValue(value: string | number | boolean) {
  if (typeof value === "boolean") return value ? "Sim" : "Não";
  return String(value);
}

export type IndicadorNegativo = { label: string; value: string };

export function listarIndicadoresNegativos(analysis?: CreditAnalysisResult | null): IndicadorNegativo[] {
  const summary = buildEffectiveSummary(analysis);
  if (!summary) return [];
  const result: IndicadorNegativo[] = [];
  const score = (label: string, data?: { score?: number | null; level?: string | null } | null) => {
    if (data?.score != null && data.score < 500) result.push({ label, value: `${data.score}${data.level ? ` · Nível ${data.level}` : ""}` });
  };
  score("Risco individual", summary.financialRisk);
  score("Risco familiar", summary.familyFinancialRisk);
  if (summary.financialRisk?.currentlyOnCollection) result.push({ label: "Risco financeiro · restrição", value: "Sim" });
  if (summary.collections?.currentlyOnCollection) {
    result.push({ label: "Cobranças · últimos 365 dias", value: summary.collections.last365DaysOccurrences == null ? "Em cobrança" : `${summary.collections.last365DaysOccurrences} ocorrência(s)` });
  }
  if (summary.indebtedness?.likelyInDebt) result.push({ label: "Endividamento", value: "Indício de dívida" });
  if (summary.financialRisk?.currentlyEmployed === false) result.push({ label: "Emprego atual", value: "Não" });
  if (summary.kyc?.currentlyPep) result.push({ label: "Pessoa politicamente exposta", value: "Sim" });
  if (summary.kyc?.currentlySanctioned) result.push({ label: "Sanção atual", value: "Sim" });
  if (summary.kyc?.previouslySanctioned) result.push({ label: "Sanção anterior", value: "Sim" });
  normalizeObjectiveIndicators(summary.objectiveIndicators).filter(indicaProblema).forEach((indicator, index) => {
    result.push({ label: indicator.label ?? indicator.code ?? `Indicador ${index + 1}`, value: formatIndicatorValue(indicator.value ?? indicator.status ?? "Detectado") });
  });
  return result;
}

const INDICADORES_JA_EXIBIDOS =new Set(["CURRENT_COLLECTION", "CURRENT_PEP", "CURRENT_SANCTION", "PREVIOUS_SANCTION"]);

function indicaProblema(indicator: ReturnType<typeof normalizeObjectiveIndicators>[number]) {
  if (indicator.code && INDICADORES_JA_EXIBIDOS.has(indicator.code)) return false;
  const value = indicator.value ?? indicator.status;
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value > 0;
  if (typeof value === "string") return ["DETECTADO", "SIM", "TRUE"].includes(value.trim().toUpperCase());
  return false;
}

function normalizeObjectiveIndicators(indicators?: CreditAnalysisResult["summary"] extends infer Summary ? Summary extends { objectiveIndicators?: infer Indicators } ? Indicators : never : never) {
  return (indicators ?? []).map((indicator) => {
    if (typeof indicator === "string") return { code: indicator, label: formatIndicatorCode(indicator), value: "Detectado" };
    return indicator;
  });
}

function buildEffectiveSummary(analysis?: CreditAnalysisResult | null): CreditAnalysisResult["summary"] {
  if (!analysis) return null;
  const financialRisk = getCheckResult(analysis.financialRisk);
  const kyc = getCheckResult(analysis.kyc);
  const familyFinancialRisk = findNestedRecord(analysis, "familyFinancialRisk") as NonNullable<CreditAnalysisResult["summary"]>["familyFinancialRisk"] | null;
  const collections = findNestedRecord(analysis, "collections") as NonNullable<CreditAnalysisResult["summary"]>["collections"] | null;
  const indebtedness = findNestedRecord(analysis, "indebtedness") as NonNullable<CreditAnalysisResult["summary"]>["indebtedness"] | null;
  const financialData = findNestedRecord(analysis, "financialData") as NonNullable<CreditAnalysisResult["summary"]>["financialData"] | null;
  const lawsuitsDistribution = findNestedRecord(analysis, "lawsuitsDistribution") as NonNullable<CreditAnalysisResult["summary"]>["lawsuitsDistribution"] | null;
  const sites = findNestedRecord(analysis, "sites") as NonNullable<CreditAnalysisResult["summary"]>["sites"] | null;
  const socialAssistance = findNestedRecord(analysis, "socialAssistance") as NonNullable<CreditAnalysisResult["summary"]>["socialAssistance"] | null;
  const demographicData = findNestedArray(analysis, "demographicData") as NonNullable<CreditAnalysisResult["summary"]>["demographicData"] | null;
  const objectiveIndicators = findNestedArray(analysis, "objectiveIndicators") as NonNullable<CreditAnalysisResult["summary"]>["objectiveIndicators"] | null;

  return {
    ...(analysis.summary ?? {}),
    financialRisk: analysis.summary?.financialRisk ?? financialRisk ?? null,
    kyc: analysis.summary?.kyc ?? kyc ?? null,
    familyFinancialRisk: analysis.summary?.familyFinancialRisk ?? familyFinancialRisk ?? null,
    collections: analysis.summary?.collections ?? collections ?? null,
    indebtedness: analysis.summary?.indebtedness ?? indebtedness ?? null,
    financialData: analysis.summary?.financialData ?? financialData ?? null,
    demographicData: analysis.summary?.demographicData ?? demographicData ?? null,
    lawsuitsDistribution: analysis.summary?.lawsuitsDistribution ?? lawsuitsDistribution ?? null,
    sites: analysis.summary?.sites ?? sites ?? null,
    socialAssistance: analysis.summary?.socialAssistance ?? socialAssistance ?? null,
    objectiveIndicators: analysis.summary?.objectiveIndicators ?? objectiveIndicators ?? null,
  };
}

function getCheckResult<T>(check?: { result?: T | null } | null) {
  return check?.result ?? null;
}

function buildIdentityBlocks(analysis?: CreditAnalysisResult | null) {
  const summary = analysis?.summary;
  if (!analysis && !summary) return [];

  const candidates: Array<[string, unknown]> = [
    ["Risco financeiro", analysis?.financialRisk],
    ["KYC", analysis?.kyc],
    ["Comparação facial", analysis?.facematch ?? summary?.faceMatch ?? summary?.face_match ?? summary?.facialComparison],
    ["Documentoscopia", summary?.documentoscopy ?? summary?.documentoscopia],
    ["OCR do documento", summary?.ocr],
    ["Validação de identidade", summary?.identityValidation ?? summary?.identity],
    ["Selfie e vivacidade", summary?.selfie],
  ];

  const documentBlocks = (analysis?.documents ?? []).flatMap((document, index) => {
    const record = toRecord(document);
    const documentIndex = pickUnknown(record, "documentIndex") ?? index + 1;
    return [
      [`Documento ${documentIndex} · Documentoscopia`, document.documentoscopy],
      [`Documento ${documentIndex} · Comparação cadastral`, document.applicationComparison],
    ] as Array<[string, unknown]>;
  });

  return [...candidates, ...documentBlocks]
    .map(([title, value]) => {
      const record = toRecord(value);
      if (!Object.keys(record).length) return null;

      const status = pickUnknown(record, "status", "result", "resultado", "approved", "isValid", "valid", "match", "matched");
      const score = pickUnknown(record, "score", "confidence", "similarity", "matchScore", "faceMatchScore", "livenessScore");
      const message = pickUnknown(record, "message", "mensagem", "reason", "description", "detail", "note", "errorCode");
      const valueLabel = status == null ? "Retornado" : formatStatusValue(status);
      const items = Object.entries(record).filter(([key, value]) => {
        const technicalKeys = ["status", "result", "resultado", "approved", "isValid", "valid", "match", "matched", "score", "confidence", "similarity", "matchScore", "faceMatchScore", "livenessScore", "message", "mensagem", "reason", "description", "detail", "note", "errorCode"];
        return !technicalKeys.includes(key) && isUsefulUnknownValue(value);
      });

      return {
        title,
        value: valueLabel,
        score: score == null ? null : formatUnknownValue(score),
        detail: message == null ? null : formatTechnicalValue(message),
        items,
        tone: getIdentityTone(status, score),
      };
    })
    .filter((block): block is NonNullable<typeof block> => Boolean(block));
}

function toRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function pickUnknown(record: Record<string, unknown>, ...keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (value != null && value !== "") return value;
  }
  return null;
}

function getIdentityTone(status: unknown, score: unknown) {
  const statusText = String(status ?? "").toLowerCase();
  const numericScore = typeof score === "number" ? score : typeof score === "string" ? Number(score.replace(",", ".")) : NaN;
  if (statusText.includes("reprov") || statusText.includes("fail") || statusText.includes("invalid") || statusText === "false") return "border-red-100 bg-red-50";
  if (statusText.includes("aprov") || statusText.includes("success") || statusText.includes("valid") || statusText === "true") return "border-emerald-100 bg-emerald-50";
  if (Number.isFinite(numericScore) && numericScore >= 80) return "border-emerald-100 bg-emerald-50";
  if (Number.isFinite(numericScore) && numericScore < 60) return "border-red-100 bg-red-50";
  return "border-slate-200 bg-slate-50";
}

function formatDate(value?: string | null) {
  if (!value || value.startsWith("0001-01-01") || value.startsWith("9999-12-31")) return "Não informado";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" }).format(date);
}

function formatCurrencyLike(value?: string | number | null) {
  if (value == null || value === "") return "Não informado";
  const numericValue = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numericValue)) return String(value);
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(numericValue);
}

function formatIndicatorCode(value: string) {
  const labels: Record<string, string> = {
    JUDICIAL_PROCESSES: "Processos judiciais",
  };
  return labels[value] ?? formatDistributionLabel(value);
}

function formatUnknownValue(value: unknown): string {
  if (typeof value === "boolean") return value ? "Sim" : "Não";
  if (typeof value === "number") return Number.isInteger(value) ? String(value) : value.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
  if (typeof value === "string") return formatTechnicalValue(value);
  if (Array.isArray(value)) return `${value.length} item(ns)`;
  if (value && typeof value === "object") return "Dados retornados";
  return "Não informado";
}

function formatStatusValue(value: unknown) {
  const normalized = String(value ?? "").trim().toUpperCase();
  const labels: Record<string, string> = {
    COMPLETED: "Concluído",
    FAILED: "Falhou",
    UNAVAILABLE: "Indisponível",
    PENDING: "Pendente",
    REVIEW_REQUIRED: "Revisão necessária",
    APPROVED: "Aprovado",
    REJECTED: "Reprovado",
    TRUE: "Sim",
    FALSE: "Não",
  };
  return labels[normalized] ?? formatTechnicalValue(value);
}

function formatTechnicalValue(value: unknown) {
  if (typeof value !== "string") return formatUnknownValue(value);
  const normalized = value.trim();
  if (!normalized) return "Não informado";
  const labels: Record<string, string> = {
    DOCUMENT_COMPARISON_UNAVAILABLE: "Comparação documental indisponível",
    DOCUMENTOSCOPY_UNAVAILABLE: "Documentoscopia indisponível",
    FACEMATCH_UNAVAILABLE: "Comparação facial indisponível",
    SELFIE_UNAVAILABLE: "Selfie indisponível",
    DOCUMENT_UNAVAILABLE: "Documento indisponível",
    AMBIGUOUS_DOCUMENT_IMAGE: "Imagem do documento ambígua",
    MISSING_DOCUMENT_IMAGE: "Imagem do documento ausente",
    MISSING_SELFIE_IMAGE: "Selfie ausente",
    OCR_UNAVAILABLE: "OCR indisponível",
    PROVIDER_UNAVAILABLE: "Provedor indisponível",
  };
  if (labels[normalized.toUpperCase()]) return labels[normalized.toUpperCase()];
  return normalized.replace(/_/g, " ").replace(/\s+/g, " ").toLowerCase().replace(/(^|\s)\S/g, (match) => match.toUpperCase());
}

function isUsefulUnknownValue(value: unknown) {
  if (value == null || value === "") return false;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "object") return Object.keys(value).length > 0;
  return true;
}

function formatRelationshipLabel(value: string) {
  const labels: Record<string, string> = {
    SELF: "Titular",
    MOTHER: "Mãe",
    FATHER: "Pai",
    BROTHER: "Irmão",
    SISTER: "Irmã",
    SPOUSE: "Cônjuge",
    CHILD: "Filho(a)",
  };
  return labels[value] ?? formatDistributionLabel(value);
}

function formatDistributionLabel(value: string) {
  const labels: Record<string, string> = {
    errorCode: "Motivo",
    documentIndex: "Documento",
    applicationComparison: "Comparação cadastral",
    documentoscopy: "Documentoscopia",
    faceMatch: "Comparação facial",
    face_match: "Comparação facial",
    matchScore: "Score da comparação",
    faceMatchScore: "Score facial",
    livenessScore: "Score de vivacidade",
    extractedFields: "Campos extraídos",
    comparedFields: "Campos comparados",
  };
  if (labels[value]) return labels[value];
  return value.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function mergeDistributions(...distributions: Array<Record<string, string | number | null | undefined> | null | undefined>) {
  return distributions.reduce<Record<string, string | number | null | undefined>>((merged, distribution) => ({ ...merged, ...(distribution ?? {}) }), {});
}

function clampScore(score?: number | null) {
  if (score == null) return 0;
  return Math.max(0, Math.min(1000, score));
}
