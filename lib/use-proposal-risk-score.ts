"use client";

import { useEffect, useState } from "react";

import { getCreditAnalysisStorageKey, readProposalRiskScore, type CreditAnalysisResult } from "@/lib/credit-analysis";

export function useProposalRiskScore(proposalId: string | number, allowFamilyReference = false) {
  const [score, setScore] = useState<{ id: string; value: ReturnType<typeof readProposalRiskScore> } | null>(null);
  const id = String(proposalId);

  useEffect(() => {
    const storageKey = getCreditAnalysisStorageKey(id);

    function apply(analysis: CreditAnalysisResult | null) {
      setScore({ id, value: readProposalRiskScore(analysis, allowFamilyReference) });
    }

    function readStored() {
      try {
        const stored = window.sessionStorage.getItem(storageKey);
        apply(stored ? JSON.parse(stored) as CreditAnalysisResult : null);
      } catch {
        apply(null);
      }
    }

    function handleCompleted(event: Event) {
      const detail = (event as CustomEvent<{ proposalId?: string; analysis?: CreditAnalysisResult }>).detail;
      if (detail?.proposalId === id) apply(detail.analysis ?? null);
    }

    readStored();
    window.addEventListener("credit-analysis-completed", handleCompleted);
    return () => window.removeEventListener("credit-analysis-completed", handleCompleted);
  }, [id, allowFamilyReference]);

  return score?.id === id ? score.value : null;
}
