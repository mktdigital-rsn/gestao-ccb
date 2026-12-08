import { AdminShell } from "@/components/admin-shell";
import { ProposalSectionSkeleton } from "@/components/proposal-detail-skeleton";

export default function ProposalDetailLoading() {
  return <AdminShell><div className="credit-ui space-y-6">
    <header className="rounded-[24px] bg-[#f4f5f6] px-7 py-8">
      <p className="text-sm font-semibold text-slate-500">Crédito / Solicitações</p>
      <h1 className="mt-4 text-3xl font-black uppercase text-slate-950">Detalhes da solicitação</h1>
      <p className="mt-3 text-sm text-slate-600">Buscando os dados atualizados da proposta…</p>
    </header>
    <ProposalSectionSkeleton label="Carregando solicitação" />
    <ProposalSectionSkeleton label="Preparando documentos e análise" />
  </div></AdminShell>;
}
