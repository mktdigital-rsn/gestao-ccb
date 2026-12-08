"use client";

import { useProposalRiskScore } from "@/lib/use-proposal-risk-score";

export function ProposalRiskScoreBadge({ proposalId }: { proposalId: string | number }) {
  const score = useProposalRiskScore(proposalId);
  if (!score) return null;

  const tone = score.value >= 700
    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
    : score.value >= 500
      ? "border-amber-200 bg-amber-50 text-amber-800"
      : "border-red-200 bg-red-50 text-red-800";

  return (
    <span className={`inline-flex min-h-14 flex-col justify-center gap-1 rounded-md border px-3.5 py-2 ${tone}`}>
      <span className="text-[11px] font-bold uppercase tracking-wide opacity-70">Score de risco</span>
      <span className="text-base font-semibold leading-tight tabular-nums">
        {score.value.toLocaleString("pt-BR")}
        {score.level ? <span className="font-semibold"> · Nível {score.level}</span> : null}
      </span>
    </span>
  );
}
