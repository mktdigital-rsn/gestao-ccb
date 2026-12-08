"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Ban, CheckCircle2, Loader2, LockKeyhole } from "lucide-react";

import { ColetaDocumentosButton } from "@/components/coleta-documentos-dialog";
import { ConsultarKycButton } from "@/components/consultar-kyc-dialog";
import { Button } from "@/components/ui/button";
import { getCreditAnalysisStorageKey, type CreditAnalysisResult } from "@/lib/credit-analysis";

export function CartaCreditoAdminActions({ id, canReview, canApprove = false, hideDocumentCollection = false, canCollectDocuments = canReview, creditAnalysisRequired = false, taxNumber, birthDate }: { id: string | number; canReview: boolean; canApprove?: boolean; hideDocumentCollection?: boolean; canCollectDocuments?: boolean; creditAnalysisRequired?: boolean; taxNumber?: string | null; birthDate?: string | null }) {
  const router = useRouter();
  const [pendingAction, setPendingAction] = useState<"aprovar" | "cancelar" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hasCreditAnalysis, setHasCreditAnalysis] = useState(() => {
    if (!creditAnalysisRequired) return true;
    if (typeof window === "undefined") return false;
    return hasCompletedFinancialAnalysis(window.sessionStorage.getItem(getCreditAnalysisStorageKey(id)));
  });
  const approveDisabled = !canApprove || pendingAction !== null || (creditAnalysisRequired && !hasCreditAnalysis);

  useEffect(() => {
    if (!creditAnalysisRequired) return;
    const proposalId = String(id);

    function handleAnalysisCompleted(event: Event) {
      const detail = (event as CustomEvent<{ proposalId?: string; analysis?: CreditAnalysisResult }>).detail;
      if (detail?.proposalId === proposalId) setHasCreditAnalysis(hasCompletedFinancialAnalysis(detail.analysis));
    }

    function handleAnalysisReset(event: Event) {
      const detail = (event as CustomEvent<{ proposalId?: string }>).detail;
      if (detail?.proposalId === proposalId) setHasCreditAnalysis(false);
    }

    window.addEventListener("credit-analysis-completed", handleAnalysisCompleted);
    window.addEventListener("credit-analysis-reset", handleAnalysisReset);
    return () => {
      window.removeEventListener("credit-analysis-completed", handleAnalysisCompleted);
      window.removeEventListener("credit-analysis-reset", handleAnalysisReset);
    };
  }, [creditAnalysisRequired, id]);

  async function submit(action: "aprovar" | "cancelar") {
    if (action === "aprovar" && approveDisabled) return;
    setPendingAction(action);
    setError(null);

    try {
      const response = await fetch(`/api/admin/carta-credito/${encodeURIComponent(String(id))}/${action}`, {
        method: "POST",
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        setError(payload?.message ?? "Não foi possível atualizar a solicitação.");
        return;
      }

      router.refresh();
    } catch {
      setError("Não foi possível atualizar a solicitação. Tente novamente.");
    } finally {
      setPendingAction(null);
    }
  }

  return (
    <div className="@container space-y-3">
      <div className="grid gap-2 @lg:grid-cols-2">
        <Button
          type="button"
          disabled={approveDisabled}
          onClick={() => submit("aprovar")}
          className={approveDisabled ? "h-auto min-h-10 whitespace-normal rounded-md border border-amber-200 bg-amber-50 text-sm font-black uppercase tracking-wide text-amber-800 opacity-100 hover:bg-amber-50" : "h-auto min-h-10 whitespace-normal rounded-md bg-emerald-600 text-sm font-black uppercase tracking-wide text-white hover:bg-emerald-700"}
        >
          {pendingAction === "aprovar" ? <Loader2 className="size-4 animate-spin" /> : approveDisabled ? <LockKeyhole className="size-4" /> : <CheckCircle2 className="size-4" />}
          Aprovar KYC/<wbr />Documentos
        </Button>
        <Button
          type="button"
          disabled={!canReview || pendingAction !== null}
          onClick={() => submit("cancelar")}
          variant="outline"
          className="h-auto min-h-10 whitespace-normal rounded-md border-red-200 bg-white text-sm font-black uppercase tracking-wide text-red-700 hover:bg-red-50"
        >
          {pendingAction === "cancelar" ? <Loader2 className="size-4 animate-spin" /> : <Ban className="size-4" />}
          Cancelar solicitação
        </Button>
        {!hideDocumentCollection && <ColetaDocumentosButton id={id} disabled={!canCollectDocuments || pendingAction !== null} />}
        <ConsultarKycButton taxNumber={taxNumber} birthDate={birthDate} disabled={pendingAction !== null} />
      </div>
      {!canReview && !canApprove && <p className="text-xs font-semibold leading-5 text-slate-500">Ações indisponíveis para o status atual da solicitação.</p>}
      {canApprove && creditAnalysisRequired && !hasCreditAnalysis && <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs font-bold leading-5 text-amber-800">A aprovação fica bloqueada até a análise de crédito ser concluída.</p>}
      {error && <p className="rounded-md border border-red-200 bg-red-50 p-3 text-xs font-semibold leading-5 text-red-700">{error}</p>}
    </div>
  );
}

function hasCompletedFinancialAnalysis(value?: string | CreditAnalysisResult | null) {
  if (!value) return false;
  try {
    const analysis = typeof value === "string" ? JSON.parse(value) as CreditAnalysisResult : value;
    const financialStatus = analysis.financialRisk?.status;
    const kycStatus = analysis.kyc?.status;
    const summary = analysis.summary;
    return financialStatus === "COMPLETED" && kycStatus === "COMPLETED" && Boolean(summary?.financialRisk && summary?.kyc) && summary?.kyc?.currentlySanctioned === false;
  } catch {
    return false;
  }
}
