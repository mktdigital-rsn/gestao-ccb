"use client";

import { useState } from "react";
import { ReceiptText } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { additionalIofRate, dailyIofRate, simulateCreditCosts, simulationFees } from "@/lib/credit-cost-simulation";
import { formatCurrency, formatPercent } from "@/lib/credit-proposals";
import { useProposalRiskScore } from "@/lib/use-proposal-risk-score";

export function ProposalCreditCosts({ proposalId, amount, installments, isBusiness }: {
  proposalId: string;
  amount: number;
  installments: number | null;
  isBusiness: boolean;
}) {
  const score = useProposalRiskScore(proposalId, true);
  const [includeFees, setIncludeFees] = useState(true);
  const result = isBusiness
    ? { ok: false, reason: "O modelo da planilha usa as alíquotas de IOF para pessoa física." } as const
    : simulateCreditCosts({ amount, installments, score: score?.value ?? null, includeFees });

  return (
    <Card className="credit-panel overflow-hidden py-0">
      <CardHeader className="credit-panel-header border-b">
        <CardTitle className="flex items-center gap-2 text-base text-slate-950">
          <span className="credit-icon"><ReceiptText className="size-4" /></span>
          Taxas e Impostos
        </CardTitle>
        <p className="text-sm text-slate-600">Modelo G8Pay V1.0 com Tabela Price e vencimentos simulados a cada 30 dias.</p>
      </CardHeader>
      <CardContent className="space-y-5 p-4 lg:p-5">
        <dl className="grid gap-3 sm:grid-cols-3">
          <CostMetric label="Valor solicitado" value={amount > 0 ? formatCurrency(amount) : "Indisponível"} />
          <CostMetric label="Parcelas solicitadas" value={installments?.toString() ?? "Indisponível"} />
          <CostMetric label={score?.source === "family" ? "Score familiar · referência" : "Score individual"} value={score?.value.toLocaleString("pt-BR") ?? "Indisponível"} />
        </dl>
        {result.ok ? (
          <>
            {score?.source === "family" && (
              <p className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
                A análise retornou somente o score familiar. Este score serve de referência para a simulação.
              </p>
            )}
            {result.usesReferenceRate && (
              <p className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
                Score abaixo de {result.rateBandMinimum}. A simulação usa {formatPercent(result.monthlyRate * 100)} a.m. como referência da primeira faixa da planilha.
              </p>
            )}
            {result.outsideWorkbookLimits && (
              <p className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
                Valor ou prazo fora da faixa original da planilha. A estimativa aplica a mesma metodologia ao valor e ao número de parcelas solicitados.
              </p>
            )}
            <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <CostMetric label="Líquido a receber por Pix" value={money(result.principal)} />
              <CostMetric label="Total a pagar com encargos" value={money(result.totalPayment)} />
              <CostMetric label="CET anual simulado" value={formatPercent(result.annualCet * 100)} />
              <CostMetric label="Custo total do crédito" value={money(result.totalPayment - result.principal)} />
            </dl>
            <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <CostMetric label={result.usesReferenceRate ? "Taxa mensal de referência" : "Taxa mensal pelo score"} value={`${formatPercent(result.monthlyRate * 100)} a.m.`} />
              <CostMetric label="Juros anuais efetivos" value={formatPercent(result.annualInterest * 100)} />
              <CostMetric label="Juros totais" value={money(result.totalInterest)} />
              <CostMetric label="Parcela Price base" value={money(result.pricePayment)} />
              <CostMetric label={`IOF diário estimado (${(dailyIofRate * 100).toLocaleString("pt-BR", { maximumFractionDigits: 4 })}% a.d.)`} value={money(result.dailyIof)} />
              <CostMetric label={`IOF adicional estimado (${formatPercent(additionalIofRate * 100)})`} value={money(result.additionalIof)} />
              <CostMetric label="IOF total estimado" value={money(result.dailyIof + result.additionalIof)} />
              <CostMetric label="Tarifas simuladas" value={money(result.fees)} />
            </dl>
            <div className="space-y-2 rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
              <label className="flex w-fit items-center gap-2 font-semibold">
                <input type="checkbox" checked={includeFees} onChange={(event) => setIncludeFees(event.target.checked)} />
                Incluir tarifas de teste
              </label>
              <p>As tarifas são hipóteses da planilha. O IOF e o CET desta aba são estimativas para conferência interna.</p>
              {includeFees && (
                <dl className="grid gap-3 sm:grid-cols-3">
                  {simulationFees.map((fee) => <CostMetric key={fee.label} label={fee.label} value={money(fee.cents)} />)}
                </dl>
              )}
            </div>
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-slate-950">Cronograma de parcelas</h3>
              <p className="text-sm text-slate-600">
                Primeiro vencimento em {result.schedule[0].days} dias e último em {result.schedule[result.schedule.length - 1].days} dias após o Pix.
              </p>
              <div className="rounded-md border">
                <Table aria-label="Cronograma simulado de parcelas">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Parcela</TableHead>
                      <TableHead>Após o Pix</TableHead>
                      <TableHead className="text-right">Amortização</TableHead>
                      <TableHead className="text-right">Juros</TableHead>
                      <TableHead className="text-right">IOF diário apurado</TableHead>
                      <TableHead className="text-right">IOF e tarifas rateados</TableHead>
                      <TableHead className="text-right">Prestação</TableHead>
                      <TableHead className="text-right">Saldo devedor</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody className="tabular-nums">
                    {result.schedule.map((row) => (
                      <TableRow key={row.number}>
                        <TableCell>{row.number}</TableCell>
                        <TableCell>{row.days} dias</TableCell>
                        <TableCell className="text-right">{money(row.amortization)}</TableCell>
                        <TableCell className="text-right">{money(row.interest)}</TableCell>
                        <TableCell className="text-right">{money(row.dailyIof)}</TableCell>
                        <TableCell className="text-right">{money(row.charges)}</TableCell>
                        <TableCell className="text-right font-semibold">{money(row.payment)}</TableCell>
                        <TableCell className="text-right">{money(row.balance)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          </>
        ) : (
          <p role="status" className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">{result.reason}</p>
        )}
      </CardContent>
    </Card>
  );
}

function CostMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border bg-white p-3">
      <dt className="text-xs font-semibold text-slate-600">{label}</dt>
      <dd className="mt-1 font-bold tabular-nums text-slate-950">{value}</dd>
    </div>
  );
}

function money(cents: number) {
  return formatCurrency(cents / 100);
}
