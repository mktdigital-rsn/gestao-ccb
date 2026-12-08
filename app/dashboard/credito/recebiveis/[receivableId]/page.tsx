import { getCcbStatusLabel } from "@/lib/ccb-status";
import Link from "next/link";
import { ArrowLeft, Banknote } from "lucide-react";

import { AdminShell } from "@/components/admin-shell";
import { CcbReceivableDetail } from "@/components/ccb-receivable-detail";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { enrichCcbCreditAmount, getProviderCcb, getProviderCcbEvents, toCcbReceivable } from "@/lib/ccb-api";
import { CcbApiFailure } from "@/components/ccb-api-failure";

const statusLabel = {
  active: "Em cobrança",
  reversed: "Estornada",
  settled: "Quitada",
  delinquent: "Inadimplente",
};

export default async function CcbReceivableDetailPage({ params }: { params: Promise<{ receivableId: string }> }) {
  const { receivableId } = await params;
  const result = await getProviderCcb(receivableId).then(item => ({ item, error: null }), (error: unknown) => ({ item: null, error }));
  if (!result.item) return <AdminShell><CcbApiFailure error={result.error} /></AdminShell>;
  const [receivable, events] = await Promise.all([
    enrichCcbCreditAmount(toCcbReceivable(result.item)),
    getProviderCcbEvents(receivableId).catch(() => null),
  ]);

  return (
    <AdminShell>
      <div className="credit-ui space-y-6">
        <header className="rounded-[24px] bg-[#f4f5f6] px-7 py-8 shadow-[inset_0_1px_0_rgba(255,255,255,.75)]">
          <div className="flex flex-col gap-7 xl:flex-row xl:items-end xl:justify-between">
            <div className="min-w-0">
              <Button asChild variant="ghost" size="sm" className="-ml-2 mb-4 rounded-md text-slate-600 hover:bg-white hover:text-slate-950">
                <Link href="/dashboard/credito/recebiveis">
                  <ArrowLeft className="size-4" />
                  Voltar para gestão CCB
                </Link>
              </Button>
              <p className="inline-flex rounded-full bg-orange-100 px-4 py-1.5 text-[11px] font-black uppercase tracking-[0.32em] text-[var(--brand-accent)]">
                Detalhe pós-CCB
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="mt-5 max-w-[920px] text-[clamp(2rem,3.3vw,3.8rem)] font-black uppercase leading-[0.94] tracking-normal text-slate-950">
                  {receivable.ccbNumber}
                </h1>
                <Badge variant="outline" className="mt-5 rounded-md border-orange-200 bg-orange-50 px-2.5 py-1 text-orange-700">{receivable.providerStatus ? getCcbStatusLabel(receivable.providerStatus) : statusLabel[receivable.status]}</Badge>
              </div>
              <p className="mt-4 max-w-3xl text-lg font-medium leading-8 text-slate-600">
                {receivable.customerName} · {receivable.taxNumber} · {receivable.confirmedProposalId ? <Link className="underline" href={`/dashboard/credito/solicitacoes/${receivable.confirmedProposalId}`}>Proposta {receivable.confirmedProposalId}</Link> : `Referência ${receivable.proposalId}`}
              </p>
            </div>
            <div className="w-full max-w-[300px] rounded-md border border-orange-100 bg-white p-4 shadow-[0_12px_28px_rgba(15,23,42,.08)] xl:shrink-0">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="inline-flex items-center gap-2 font-bold text-slate-700"><Banknote className="size-4 text-[var(--brand-accent)]" /> Valor do crédito</span>
                <strong className="text-[var(--brand-accent)]">{receivable.disbursedCreditAmount == null ? "Não informado" : new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(receivable.disbursedCreditAmount)}</strong>
              </div>
            </div>
          </div>
        </header>

        <CcbReceivableDetail receivable={receivable} />
        <section className="rounded-xl border bg-white p-5">
          <h2 className="mb-3 text-lg font-semibold">Eventos da CCB</h2>
          {!events ? <p role="alert">Não foi possível consultar os eventos.</p> :
            events.length === 0 ? <p>Nenhum evento registrado.</p> :
              <ul className="divide-y">
                {events.map((event) => <li key={event.id} className="flex flex-wrap gap-x-4 py-2 text-sm">
                  <strong>{event.type}</strong>
                  <span>{event.actor}</span>
                  <time dateTime={event.createdAt}>{event.createdAt}</time>
                </li>)}
              </ul>}
        </section>
      </div>
    </AdminShell>
  );
}
