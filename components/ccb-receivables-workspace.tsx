"use client";

import { getCcbStatusLabel } from "@/lib/ccb-status";

import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { Activity, Banknote, BellRing, CalendarDays, CheckCircle2, ClipboardList, Eye, FileText, Filter, MoreHorizontal, PieChart, ReceiptText, Search, TrendingUp, X } from "lucide-react";

import { CcbExportActions, type CcbExportBrand } from "@/components/ccb-export-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { CcbInstallmentStatus, CcbReceivable, CcbReceivableStatus } from "@/lib/ccb-receivables";
import { getCcbProgress, getCcbReturnedAmount, summarizeCcbReceivables } from "@/lib/ccb-receivables";
import { formatCurrency } from "@/lib/credit-proposals";

type ReceivableFilter = string;
type InstallmentFilter = "all" | CcbInstallmentStatus | "pending";
type PeriodShortcut = "day" | "month" | "year";

const defaultStartDate = "";
const defaultEndDate = "";
const statusViews: Array<{ key: ReceivableFilter; label: string }> = [
  { key: "all", label: "Todas" },
  { key: "active", label: "Em cobrança" },
  { key: "delinquent", label: "Inadimplentes" },
  { key: "reversed", label: "Estornadas" },
  { key: "settled", label: "Quitadas" },
];
const periodShortcuts: Array<{ key: PeriodShortcut; label: string }> = [
  { key: "day", label: "Dia" },
  { key: "month", label: "Mês" },
  { key: "year", label: "Ano" },
];

const statusLabels: Record<CcbReceivableStatus, string> = {
  active: "Em cobrança",
  reversed: "Estornada",
  settled: "Quitada",
  delinquent: "Inadimplente",
};

export function CcbReceivablesWorkspace({ receivables, brand, financialDataAvailable = true }: { receivables: CcbReceivable[]; brand: CcbExportBrand; financialDataAvailable?: boolean }) {
  const statusViewsToShow = financialDataAvailable ? statusViews : [
    { key: "all", label: "Todas" },
    ...Array.from(new Set(receivables.map(item => item.providerStatus).filter((status): status is string => Boolean(status)))).map(status => ({ key: status, label: getCcbStatusLabel(status) })),
  ];
  const [query, setQuery] = useState("");
  const [searchDraft, setSearchDraft] = useState("");
  const [statusFilter, setStatusFilter] = useState<ReceivableFilter>("all");
  const [installmentFilter, setInstallmentFilter] = useState<InstallmentFilter>("all");
  const [startDate, setStartDate] = useState(defaultStartDate);
  const [endDate, setEndDate] = useState(defaultEndDate);
  const [shortcut, setShortcut] = useState<PeriodShortcut | null>(null);

  const periodItems = useMemo(() => {
    const start = startDate ? new Date(`${startDate}T00:00:00`) : null;
    const end = endDate ? new Date(`${endDate}T23:59:59`) : null;
    return receivables.filter((item) => {
      const date = new Date(`${item.disbursedAt}T12:00:00`);
      if (start && date < start) return false;
      if (end && date > end) return false;
      return true;
    });
  }, [endDate, receivables, startDate]);

  const filteredItems = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return periodItems.filter((item) => {
      if (statusFilter !== "all" && (item.providerStatus || item.status) !== statusFilter) return false;
      if (installmentFilter === "pending" && !item.installments.some((installment) => installment.status === "open" || installment.status === "overdue")) return false;
      if (installmentFilter !== "all" && installmentFilter !== "pending" && !item.installments.some((installment) => installment.status === installmentFilter)) return false;
      if (!normalized) return true;
      return [item.ccbNumber, item.proposalId, item.customerName, item.taxNumber, item.product].some((value) => value.toLowerCase().includes(normalized));
    });
  }, [installmentFilter, periodItems, query, statusFilter]);

  const summary = summarizeCcbReceivables(periodItems);
  const disbursedItems = periodItems.filter((item) => item.providerStatus === "DISBURSED");
  const confirmedCreditItems = disbursedItems.filter((item) => item.disbursedCreditAmount != null);
  const creditTotal = confirmedCreditItems.reduce((total, item) => total + (item.disbursedCreditAmount ?? 0), 0);
  const creditCoverage = `${confirmedCreditItems.length} de ${disbursedItems.length} desembolsadas com valor`;
  const statusSegments = [
    { label: "Em cobrança", value: periodItems.filter((item) => item.status === "active").length, color: "#2563eb" },
    { label: "Quitadas", value: periodItems.filter((item) => item.status === "settled").length, color: "#059669" },
    { label: "Inadimplentes", value: periodItems.filter((item) => item.status === "delinquent").length, color: "#dc2626" },
    { label: "Estornado DOC", value: summary.reversedDocumentLoans, color: "#d97706" },
    { label: "Estornado FIN", value: summary.reversedFinancialLoans, color: "#7c3aed" },
  ];
  const returnBars = periodItems.map((item) => ({
    label: item.ccbNumber.replace("CCB-2026-", ""),
    returned: getCcbReturnedAmount(item),
    pending: Math.max(0, item.approvedAmount - getCcbReturnedAmount(item)),
  }));

  function applyShortcut(next: PeriodShortcut) {
    const now = new Date();
    const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
    setStartDate(next === "day" ? today : next === "month" ? `${today.slice(0, 7)}-01` : `${today.slice(0, 4)}-01-01`);
    setEndDate(today);
    setShortcut(next);
  }

  function clearFilters() {
    setQuery("");
    setSearchDraft("");
    setStatusFilter("all");
    setInstallmentFilter("all");
    setStartDate(defaultStartDate);
    setEndDate(defaultEndDate);
    setShortcut(null);
  }

  function scrollToList(nextStatusFilter: ReceivableFilter, nextInstallmentFilter: InstallmentFilter) {
    setStatusFilter(nextStatusFilter);
    setInstallmentFilter(nextInstallmentFilter);
    requestAnimationFrame(() => {
      document.getElementById("lista-ccb")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold text-slate-950">
            Crédito <span className="text-base font-normal text-muted-foreground">| Gestão CCB</span>
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-slate-500">Acompanhe cobranças, boletos, parcelas pagas, pendentes, estornos e inadimplência após a aprovação.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 rounded-[10px] border bg-white p-1.5 shadow-sm">
          {periodShortcuts.map((option) => {
            const active = shortcut === option.key;
            return (
              <Button
                key={option.key}
                type="button"
                variant={active ? "default" : "ghost"}
                size="sm"
                className={`rounded-[10px] normal-case tracking-normal ${active ? "bg-[var(--brand-accent)] text-white hover:bg-[var(--brand-accent)]/90" : "text-slate-600"}`}
                onClick={() => applyShortcut(option.key)}
              >
                {option.label}
              </Button>
            );
          })}
        </div>
      </div>

      <Card className="gap-0 rounded-[8px] bg-white py-0 shadow-sm">
        <CardHeader className="px-3 py-1.5">
          <CardTitle className="text-sm font-semibold text-slate-900">Filtro</CardTitle>
        </CardHeader>
        <CardContent className="px-3 pb-2 pt-0">
          <form
            className="flex flex-wrap items-end gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2"
            onSubmit={(event) => {
              event.preventDefault();
              setQuery(searchDraft.trim());
            }}
          >
            <label className="grid min-w-[220px] flex-[1.4] gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Buscar</span>
              <span className="relative block">
                <Input
                  value={searchDraft}
                  onChange={(event) => setSearchDraft(event.target.value)}
                  placeholder="Buscar CCB, cliente ou proposta"
                  autoComplete="off"
                  aria-label="Buscar CCB, cliente ou proposta"
                  className="h-8 bg-white pr-9 text-sm normal-case tracking-normal"
                />
                <button
                  type="submit"
                  aria-label="Buscar"
                  className="absolute top-1/2 right-1.5 grid size-6 -translate-y-1/2 place-items-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                >
                  <Search aria-hidden="true" className="size-4" />
                </button>
              </span>
            </label>
            <FilterSelect label="Status" value={statusFilter} onChange={(value) => setStatusFilter(value as ReceivableFilter)}>
              <option value="all">Todas</option>
              <option value="active">Em cobrança</option>
              <option value="delinquent">Inadimplentes</option>
              <option value="reversed">Estornadas</option>
              <option value="settled">Quitadas</option>
            </FilterSelect>
            <FilterSelect label="Parcelas" value={installmentFilter} onChange={(value) => setInstallmentFilter(value as InstallmentFilter)}>
              <option value="all">Todas</option>
              <option value="pending">Com saldo aberto</option>
              <option value="overdue">Com parcela vencida</option>
              <option value="paid">Com parcela paga</option>
              <option value="reversed">Com estorno</option>
            </FilterSelect>
            <label className="grid min-w-[140px] flex-1 gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Início</span>
              <Input type="date" value={startDate} aria-label="Início" onChange={(event) => { setStartDate(event.target.value); setShortcut(null); }} className="h-8 bg-white text-sm normal-case tracking-normal" />
            </label>
            <label className="grid min-w-[140px] flex-1 gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Fim</span>
              <Input type="date" value={endDate} aria-label="Fim" onChange={(event) => { setEndDate(event.target.value); setShortcut(null); }} className="h-8 bg-white text-sm normal-case tracking-normal" />
            </label>
            <div className="flex items-center gap-2">
              <Button type="submit" className="h-8 bg-[var(--brand-accent)] px-3 text-sm text-white normal-case tracking-normal hover:bg-[var(--brand-accent)]/90">Buscar</Button>
              <Button type="button" variant="outline" onClick={clearFilters} className="h-8 bg-white px-3 text-sm normal-case tracking-normal">Limpar</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="credit-ui space-y-6">
      <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <MetricCard tone="slate" seed={19} icon={<FileText className="size-4" />} label="CCBs emitidas" value={String(summary.totalLoans)} detail={financialDataAvailable ? `${summary.activeLoans} em cobrança` : "Registros da API"} onClick={() => scrollToList("all", "all")} />
        <MetricCard tone="green" seed={41} icon={<Banknote className="size-4" />} label="Valor do crédito" value={financialDataAvailable ? formatCurrency(summary.generatedAmount) : confirmedCreditItems.length ? formatCurrency(creditTotal) : "—"} detail={financialDataAvailable ? "CCBs aprovadas/liberadas" : creditCoverage} onClick={() => scrollToList("all", "all")} />
        <MetricCard tone="green" seed={52} icon={<CheckCircle2 className="size-4" />} label="Valor recebido" value={financialDataAvailable ? formatCurrency(summary.returnedAmount) : "—"} detail={financialDataAvailable ? `${summary.paidInstallments} parcelas pagas` : "Não informado pela API"} onClick={() => scrollToList("all", "paid")} />
        <MetricCard tone="amber" seed={73} icon={<ReceiptText className="size-4" />} label="Pendente" value={financialDataAvailable ? formatCurrency(summary.pendingAmount) : "—"} detail={financialDataAvailable ? `${summary.pendingInstallments} parcelas em aberto` : "Não informado pela API"} onClick={() => scrollToList("all", "pending")} />
        <MetricCard tone="red" seed={28} icon={<BellRing className="size-4" />} label="Inadimplência" value={financialDataAvailable ? formatCurrency(summary.delinquentAmount) : "—"} detail={financialDataAvailable ? `${summary.delinquentInstallments} parcelas vencidas` : "Não informado pela API"} onClick={() => scrollToList("delinquent", "overdue")} />
        <MetricCard tone="slate" seed={64} icon={<TrendingUp className="size-4" />} label="Ticket médio" value={financialDataAvailable ? formatCurrency(summary.averageTicket) : "—"} detail="Valor médio por CCB" onClick={() => scrollToList("all", "all")} />
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px_360px]">
        <ChartCard icon={<TrendingUp className="size-4" />} title="Retorno por CCB" detail={financialDataAvailable ? "Pago x saldo previsto" : "Valor do crédito nas cédulas desembolsadas"}>
          {financialDataAvailable ? <StackedReturnBars items={returnBars} /> : (
            <div className="space-y-3 text-sm text-slate-600">
              <p>Pagamentos das parcelas e saldo de cobrança indisponíveis na integração atual.</p>
              <ul className="divide-y">
                {disbursedItems.map((item) => (
                  <li key={item.id} className="flex justify-between gap-3 py-2">
                    <span>{item.ccbNumber}</span>
                    <strong className="tabular-nums text-slate-950">{item.disbursedCreditAmount == null ? "Não informado" : formatCurrency(item.disbursedCreditAmount)}</strong>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </ChartCard>
        <ChartCard icon={<PieChart className="size-4" />} title="Situação da carteira" detail="Contratos pós-aprovação">
          {financialDataAvailable ? <StatusDonut segments={statusSegments} center={String(periodItems.length)} /> : <StatusDonut segments={Array.from(new Set(periodItems.map(item => item.providerStatus || item.status))).map((label, index) => ({ label: getCcbStatusLabel(label), value: periodItems.filter(item => (item.providerStatus || item.status) === label).length, color: ["#2563eb", "#059669", "#d97706", "#7c3aed"][index % 4] }))} center={String(periodItems.length)} />}
        </ChartCard>
        <ChartCard icon={<Activity className="size-4" />} title="Alertas operacionais" detail={financialDataAvailable ? "Prioridade de cobrança" : "Status da emissão e do desembolso"}>
          {financialDataAvailable ? <AlertSummary overdue={summary.delinquentInstallments} pending={summary.pendingInstallments} reversedDoc={summary.reversedDocumentLoans} reversedFin={summary.reversedFinancialLoans} buckets={summary.delinquencyBuckets} /> : (
            <div className="space-y-3">
              <AlertLine tone="orange" label="Desembolsadas sem valor vinculado" value={String(disbursedItems.length - confirmedCreditItems.length)} />
              <AlertLine tone="amber" label="Desembolsos em conciliação" value={String(periodItems.filter((item) => item.providerStatus === "PAYMENT_RECONCILE_PENDING").length)} />
              <AlertLine tone="red" label="CCBs com erro de integração" value={String(periodItems.filter((item) => item.providerStatus === "ERROR").length)} />
              <p className="text-sm text-slate-600">Alertas de parcelas vencidas dependem dos dados de cobrança.</p>
            </div>
          )}
        </ChartCard>
      </section>

      <section>
        <Card id="lista-ccb" className="credit-panel scroll-mt-5 overflow-hidden py-0">
          <CardHeader className="border-b bg-white px-7 py-6">
            <div className="flex w-full flex-wrap items-center justify-between gap-4">
              <div className="grid min-w-0 gap-2">
                <CardTitle className="flex items-center gap-3 text-xl text-slate-950">
                  <span className="grid size-9 place-items-center rounded-md bg-orange-50 text-[var(--brand-accent)] ring-1 ring-orange-200"><ClipboardList className="size-4" /></span>
                  CCBs em recebimento
                </CardTitle>
                <CardDescription>{filteredItems.length} {filteredItems.length === 1 ? "contrato aprovado ou estornado" : "contratos aprovados ou estornados"} no período.</CardDescription>
              </div>
              <CcbExportActions items={filteredItems} brand={brand} />
            </div>
          </CardHeader>
          <CardContent className="space-y-5 p-5 sm:p-6">
            <div className="rounded-md border border-slate-200 bg-white p-3 shadow-[0_8px_22px_rgba(15,23,42,.04)] sm:p-4">
              <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
                <label className="relative block min-w-0 xl:w-[360px] xl:shrink-0">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    value={query}
                    onChange={(event) => { setQuery(event.target.value); setSearchDraft(event.target.value); }}
                    placeholder="Buscar CCB, cliente ou proposta"
                    className="h-10 rounded-md border-slate-200 bg-white pl-9 text-sm font-medium normal-case tracking-normal shadow-sm"
                  />
                </label>
                <div className="grid min-w-0 flex-1 gap-1 rounded-md bg-slate-100 p-1 sm:grid-cols-2 xl:grid-cols-5">
                  {statusViewsToShow.map((view) => {
                    const active = statusFilter === view.key;
                    return (
                      <Button
                        key={view.key}
                        type="button"
                        variant={active ? "default" : "ghost"}
                        size="sm"
                        onClick={() => setStatusFilter(view.key)}
                        className={active ? "h-9 min-w-0 rounded-md bg-[var(--brand-accent)] px-2.5 text-[10px] font-black uppercase tracking-wide text-white shadow-md hover:bg-[var(--brand-accent)]/90 2xl:text-[11px]" : "h-9 min-w-0 rounded-md px-2.5 text-[10px] font-black uppercase tracking-wide text-slate-600 hover:bg-white 2xl:text-[11px]"}
                      >
                        <span className="truncate">{view.label}</span>
                      </Button>
                    );
                  })}
                </div>
              </div>

              <div className="my-3 h-px bg-slate-200" />

              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wide text-slate-800">
                <CalendarDays className="size-4 text-[var(--brand-accent)]" />
                Filtrar por período
              </div>

              <div className="mt-3 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
                <div className="grid min-w-0 gap-2 sm:grid-cols-2 lg:grid-cols-[180px_180px_220px_auto] lg:items-end">
                  <label className="grid min-w-0 gap-1 text-[11px] font-black uppercase tracking-wide text-[var(--brand-accent)]">
                    Início
                    <Input type="date" value={startDate} aria-label="Início" onChange={(event) => { setStartDate(event.target.value); setShortcut(null); }} className="h-10 rounded-md border-slate-200 bg-white px-3 text-sm font-semibold normal-case tracking-normal shadow-sm" />
                  </label>
                  <label className="grid min-w-0 gap-1 text-[11px] font-black uppercase tracking-wide text-[var(--brand-accent)]">
                    Fim
                    <Input type="date" value={endDate} aria-label="Fim" onChange={(event) => { setEndDate(event.target.value); setShortcut(null); }} className="h-10 rounded-md border-slate-200 bg-white px-3 text-sm font-semibold normal-case tracking-normal shadow-sm" />
                  </label>
                  <label className="grid min-w-0 gap-1 text-[11px] font-black uppercase tracking-wide text-[var(--brand-accent)]">
                    Parcelas
                    <select value={installmentFilter} aria-label="Parcelas" onChange={(event) => setInstallmentFilter(event.target.value as InstallmentFilter)} className="h-10 min-w-0 rounded-md border border-slate-200 bg-white px-3 text-sm font-semibold normal-case tracking-normal text-slate-700 shadow-sm outline-none transition focus:border-[var(--brand-accent)] focus:ring-2 focus:ring-orange-100">
                      <option value="all">Todas</option>
                      <option value="pending">Com saldo aberto</option>
                      <option value="overdue">Com parcela vencida</option>
                      <option value="paid">Com parcela paga</option>
                      <option value="reversed">Com estorno</option>
                    </select>
                  </label>
                  <Button type="button" variant="outline" onClick={clearFilters} className="h-10 w-full rounded-md border-slate-200 bg-white px-3 text-sm font-bold text-slate-700 hover:border-orange-200 hover:bg-orange-50 hover:text-[var(--brand-accent)] sm:w-auto lg:w-[124px]">
                    <X className="size-4" />
                    Limpar
                  </Button>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2 text-xs font-semibold text-slate-500 lg:shrink-0">
                  <span className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5">
                    <Filter className="size-3.5" />
                    {filteredItems.length} {filteredItems.length === 1 ? "CCB encontrada" : "CCBs encontradas"}
                  </span>
                  <span className={summary.delinquentInstallments ? "inline-flex h-10 items-center gap-2 rounded-md border border-red-200 bg-red-50 px-2.5 text-red-700" : "inline-flex h-10 items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 text-slate-500"}>
                    <BellRing className={summary.delinquentInstallments ? "size-3.5 animate-pulse" : "size-3.5"} />
                    {summary.delinquentInstallments} {summary.delinquentInstallments === 1 ? "parcela vencida" : "parcelas vencidas"}
                  </span>
                </div>
              </div>
            </div>

            <div className="overflow-hidden rounded-[10px] border border-slate-200">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>CCB</TableHead>
                  <TableHead>Cliente</TableHead>
                  <TableHead>CPF/CNPJ</TableHead>
                  <TableHead>Produto</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Retorno</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead className="text-right">Ação</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredItems.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <div className="font-semibold text-slate-950">{item.ccbNumber}</div>
                    </TableCell>
                    <TableCell className="max-w-52 truncate font-semibold text-slate-800" title={item.customerName}>{item.customerName}</TableCell>
                    <TableCell className="whitespace-nowrap text-sm font-medium text-slate-500">{item.taxNumber}</TableCell>
                    <TableCell>
                      <div className="font-semibold text-slate-800">{item.product}</div>
                      <div className="text-xs text-slate-500">Proposta {item.proposalId}</div>
                    </TableCell>
                    <TableCell>{item.providerStatus ? <Badge variant="outline">{getCcbStatusLabel(item.providerStatus)}</Badge> : <StatusBadge status={item.status} />}</TableCell>
                    <TableCell>
                      <div className="h-2 overflow-hidden rounded-sm bg-slate-100">
                        <div className="h-full rounded-sm bg-[linear-gradient(90deg,var(--credit-brand-accent,#e25700),var(--credit-brand-end,#f59e0b))]" style={{ width: `${getCcbProgress(item)}%` }} />
                      </div>
                      <div className="mt-1 text-xs font-semibold text-slate-500">{financialDataAvailable ? `${getCcbProgress(item)}% pago` : "Não informado"}</div>
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">{item.disbursedCreditAmount != null ? formatCurrency(item.disbursedCreditAmount) : item.financialDataAvailable === false ? "—" : formatCurrency(item.approvedAmount)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1.5">
                        <Button asChild size="icon" variant="outline" className="size-8 rounded-md bg-white text-slate-600 hover:border-orange-200 hover:bg-orange-50 hover:text-[var(--brand-accent)]" title="Ver detalhes">
                          <Link href={`/dashboard/credito/recebiveis/${item.id}`} aria-label={`Ver detalhe de ${item.ccbNumber}`}>
                            <Eye className="size-4" />
                          </Link>
                        </Button>
                        <Button type="button" size="icon" variant="outline" className="size-8 rounded-md bg-white text-slate-600 hover:border-orange-200 hover:bg-orange-50 hover:text-[var(--brand-accent)]" title="Mais ações">
                          <MoreHorizontal className="size-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {!filteredItems.length && (
                  <TableRow>
                    <TableCell colSpan={8} className="py-10 text-center text-sm text-slate-500">Nenhuma CCB encontrada para estes filtros.</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
            </div>
          </CardContent>
        </Card>
      </section>
      </div>
    </div>
  );
}

const kpiTones = {
  green: { shell: "border-emerald-100 bg-emerald-50", text: "text-emerald-800", value: "text-emerald-700", color: "#059669" },
  amber: { shell: "border-amber-200 bg-amber-50", text: "text-amber-800", value: "text-amber-800", color: "#d97706" },
  slate: { shell: "border-slate-200 bg-slate-50", text: "text-slate-500", value: "text-slate-900", color: "#64748b" },
  red: { shell: "border-red-200 bg-red-50", text: "text-red-800", value: "text-red-700", color: "#dc2626" },
} as const;

function MetricCard({ icon, label, value, detail, tone, onClick }: { icon: ReactNode; label: string; value: string; detail: string; tone: keyof typeof kpiTones; seed: number; onClick?: () => void }) {
  const styles = kpiTones[tone];
  return (
    <button type="button" onClick={onClick} className={`rounded-xl border p-4 text-left transition hover:-translate-y-0.5 hover:border-[var(--brand-accent)] ${styles.shell}`}>
      <p className={`flex items-center gap-2 text-xs ${styles.text}`}>{icon}{label}</p>
      <p className={`mt-2 text-xl font-semibold leading-tight tracking-tight ${styles.value}`}>{value}</p>
      <div className="mt-3 h-14 w-full" aria-hidden="true" />
      <p className={`mt-3 truncate text-xs ${styles.text}`}>{detail}</p>
    </button>
  );
}

function FilterSelect({ label, value, onChange, children }: { label: string; value: string; onChange: (value: string) => void; children: ReactNode }) {
  return (
    <label className="grid min-w-[140px] flex-1 gap-1">
      <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{label}</span>
      <select value={value} aria-label={label} onChange={(event) => onChange(event.target.value)} className="h-8 rounded-md border border-slate-200 bg-white px-2 text-sm text-slate-700 outline-none focus:border-[var(--brand-accent)] focus:ring-2 focus:ring-orange-100">
        {children}
      </select>
    </label>
  );
}

function StatusBadge({ status }: { status: CcbReceivableStatus }) {
  const className = {
    active: "border-blue-200 bg-blue-50 text-blue-700",
    reversed: "border-amber-200 bg-amber-50 text-amber-700",
    settled: "border-emerald-200 bg-emerald-50 text-emerald-700",
    delinquent: "border-red-200 bg-red-50 text-red-700",
  }[status];

  return <Badge variant="outline" className={className}>{statusLabels[status]}</Badge>;
}

function ChartCard({ icon, title, detail, children }: { icon: ReactNode; title: string; detail: string; children: ReactNode }) {
  return (
    <Card className="credit-panel overflow-hidden py-0">
      <CardHeader className="credit-panel-header border-b">
        <CardTitle className="flex items-center gap-2 text-sm text-slate-950">
          <span className="credit-icon">{icon}</span>
          {title}
        </CardTitle>
        <p className="text-xs text-slate-500">{detail}</p>
      </CardHeader>
      <CardContent className="p-4">{children}</CardContent>
    </Card>
  );
}

function StackedReturnBars({ items }: { items: Array<{ label: string; returned: number; pending: number }> }) {
  const max = Math.max(...items.map((item) => item.returned + item.pending), 1);
  return (
    <div className="space-y-3">
      {items.map((item) => {
        const returnedWidth = (item.returned / max) * 100;
        const pendingWidth = (item.pending / max) * 100;
        return (
          <div key={item.label} className="grid gap-1">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-600">
              <span>{item.label}</span>
              <span>{formatCurrency(item.returned)}</span>
            </div>
            <div className="flex h-3 overflow-hidden rounded-sm bg-slate-100">
              <div className="bg-emerald-500" style={{ width: `${returnedWidth}%` }} />
              <div className="bg-orange-300" style={{ width: `${pendingWidth}%` }} />
            </div>
          </div>
        );
      })}
      <div className="flex gap-4 text-xs font-semibold text-slate-500">
        <span className="inline-flex items-center gap-2"><span className="size-2 rounded-full bg-emerald-500" />Retornado</span>
        <span className="inline-flex items-center gap-2"><span className="size-2 rounded-full bg-orange-300" />Pendente</span>
      </div>
    </div>
  );
}

function StatusDonut({ segments, center }: { segments: Array<{ label: string; value: number; color: string }>; center: string }) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0) || 1;
  const stops = segments.reduce<{ cursor: number; values: string[] }>((acc, segment) => {
    const end = acc.cursor + (segment.value / total) * 100;
    return { cursor: end, values: [...acc.values, `${segment.color} ${acc.cursor}% ${end}%`] };
  }, { cursor: 0, values: [] }).values.join(", ");

  return (
    <div className="grid gap-4 sm:grid-cols-[112px_minmax(0,1fr)] sm:items-center">
      <div className="grid aspect-square w-[112px] place-items-center rounded-full" style={{ background: `conic-gradient(${stops})` }}>
        <div className="grid size-[66px] place-items-center rounded-full bg-white shadow-inner">
          <strong className="text-xl text-slate-950">{center}</strong>
        </div>
      </div>
      <div className="space-y-2">
        {segments.map((segment) => (
          <div key={segment.label} className="flex items-center justify-between gap-2 text-sm">
            <span className="inline-flex items-center gap-2 text-slate-600"><span className="size-2.5 rounded-full" style={{ background: segment.color }} />{segment.label}</span>
            <strong className="tabular-nums text-slate-950">{segment.value}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

function AlertSummary({ overdue, pending, reversedDoc, reversedFin, buckets }: { overdue: number; pending: number; reversedDoc: number; reversedFin: number; buckets: ReturnType<typeof summarizeCcbReceivables>["delinquencyBuckets"] }) {
  return (
    <div className="space-y-3">
      <AlertLine tone="red" label="Parcelas vencidas" value={String(overdue)} />
      <AlertLine tone="orange" label="Parcelas em aberto" value={String(pending)} />
      <AlertLine tone="amber" label="CCBs-DOC estornadas" value={String(reversedDoc)} />
      <AlertLine tone="purple" label="CCBs-FIN estornadas" value={String(reversedFin)} />
      <div className="rounded-md border border-red-100 bg-white p-3">
        <p className="text-xs font-black uppercase tracking-wide text-slate-500">Faixas de atraso</p>
        <div className="mt-3 space-y-2">
          {Object.values(buckets).map((bucket) => (
            <div key={bucket.label} className="flex items-center justify-between gap-3 text-xs font-bold text-slate-700">
              <span>{bucket.label}</span>
              <span>{bucket.count} · {formatCurrency(bucket.amount)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function AlertLine({ tone, label, value }: { tone: "red" | "orange" | "amber" | "purple"; label: string; value: string }) {
  const className = {
    red: "border-red-200 bg-red-50 text-red-700",
    orange: "border-orange-200 bg-orange-50 text-orange-700",
    amber: "border-amber-200 bg-amber-50 text-amber-700",
    purple: "border-violet-200 bg-violet-50 text-violet-700",
  }[tone];

  return (
    <div className={`flex items-center justify-between rounded-md border px-3 py-2 text-sm font-semibold ${className}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
