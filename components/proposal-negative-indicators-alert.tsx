"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, ArrowDown, BadgeX } from "lucide-react";

import { listarIndicadoresNegativos } from "@/components/credit-analysis-service-panel";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getCreditAnalysisStorageKey, type CreditAnalysisResult } from "@/lib/credit-analysis";

export function ProposalNegativeIndicatorsAlert({ proposalId }: { proposalId: string | number }) {
  const id = String(proposalId);
  const [state, setState] = useState<{ id: string; analysis: CreditAnalysisResult | null } | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    function apply(analysis: CreditAnalysisResult | null) {
      setState({ id, analysis });
    }

    try {
      const stored = window.sessionStorage.getItem(getCreditAnalysisStorageKey(id));
      apply(stored ? JSON.parse(stored) as CreditAnalysisResult : null);
    } catch {
      apply(null);
    }

    function handleCompleted(event: Event) {
      const detail = (event as CustomEvent<{ proposalId?: string; analysis?: CreditAnalysisResult }>).detail;
      if (detail?.proposalId === id) apply(detail.analysis ?? null);
    }

    window.addEventListener("credit-analysis-completed", handleCompleted);
    return () => window.removeEventListener("credit-analysis-completed", handleCompleted);
  }, [id]);

  const indicadores = state?.id === id ? listarIndicadoresNegativos(state.analysis) : [];
  if (!indicadores.length) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-3 inline-flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-3.5 py-2 text-left text-sm font-black text-red-800 shadow-sm transition-colors hover:bg-red-100"
      >
        <AlertTriangle className="size-4 shrink-0" />
        Indicadores negativos encontrados: {indicadores.length}
        <span className="text-xs font-bold text-red-700 underline">Ver detalhes</span>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-800">
              <AlertTriangle className="size-5" />
              Indicadores negativos encontrados: {indicadores.length}
            </DialogTitle>
            <DialogDescription>Resultado da última análise de crédito da proposta.</DialogDescription>
          </DialogHeader>
          <ul className="max-h-[60vh] space-y-2 overflow-y-auto">
            {indicadores.map((indicador, index) => (
              <li key={`${indicador.label}-${index}`} className="flex items-center gap-3 rounded-md border border-red-200 bg-red-50 p-3">
                <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-md bg-white text-red-700"><BadgeX className="size-4" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-black uppercase tracking-wide text-slate-600">{indicador.label}</span>
                  <span className="block text-sm text-red-800">{indicador.value}</span>
                </span>
              </li>
            ))}
          </ul>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">Fechar</Button>
            </DialogClose>
            <DialogClose asChild>
              <Button asChild className="bg-[var(--brand-accent)] text-white hover:opacity-90">
                <a href="#analise-credito"><ArrowDown className="size-4" />Ver análise de crédito</a>
              </Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
