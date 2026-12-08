"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, ArrowUpDown, BellRing, CalendarDays, FileSearch, Filter, MoreHorizontal, Search, X } from "lucide-react";

import { ProposalNavigationIndicator } from "@/components/proposal-navigation-indicator";
import { CreditExportActions, type CreditExportBrand } from "@/components/credit-export-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatSlaDuration, getBusinessMinutes, formatCurrency, mapCartaCreditoToCreditProposal, type CartaCreditoLike, type CreditProposal, type CreditProposalStatus } from "@/lib/credit-proposals";
import { queueQuery } from "@/lib/credit-queue-query";


type QueueView = "mine" | "documents" | "manual" | "fraud";
type AmountFilter = "all" | "low" | "mid" | "high";
type ScoreFilter = "all" | "low" | "medium" | "high";
type KycFilter = "all" | "validated" | "divergent" | "pending";
type PeriodFilter = "all" | "today" | "week" | "month" | "year" | "custom";
type SlaFilter = "high" | "medium" | "low";

const queueViews: Array<{ key: QueueView; label: string }> = [
  { key: "mine", label: "Minhas atribuições" },
  { key: "documents", label: "Aguardando documentos" },
  { key: "manual", label: "Em análise humana" },
  { key: "fraud", label: "Casos suspeitos / antifraude" },
];

const statusLabels: Record<CreditProposalStatus, string> = {
  automatic_review: "Análise automática",
  manual_review: "Análise manual",
  pending_documents: "Pendenciado",
  waiting_signature: "Aguardando CCB",
  payment_queue: "Fila de pagamento",
  paid: "Pago",
  rejected: "Recusado",
};

const statusClassNames: Record<CreditProposalStatus, string> = {
  automatic_review: "border-blue-200 bg-blue-50 text-blue-700",
  manual_review: "border-orange-200 bg-orange-50 text-orange-700",
  pending_documents: "border-amber-200 bg-amber-50 text-amber-700",
  waiting_signature: "border-emerald-200 bg-emerald-50 text-emerald-700",
  payment_queue: "border-cyan-200 bg-cyan-50 text-cyan-700",
  paid: "border-green-200 bg-green-50 text-green-700",
  rejected: "border-red-200 bg-red-50 text-red-700",
};

const defaultQueueDate = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

const periodShortcuts: Array<{ key: PeriodFilter; label: string }> = [
  { key: "today", label: "Dia" },
  { key: "month", label: "Mês" },
  { key: "year", label: "Ano" },
];

export function CreditWorkQueue({
  initialStatusFilter,
  initialSlaFilter,
  initialPeriod,
  brand,
  children,
}: {
  initialStatusFilter?: string | null;
  initialSlaFilter?: string | null;
  initialPeriod?: string | null;
  brand: CreditExportBrand;
  children?: ReactNode;
}) {
  const [activeView, setActiveView] = useState<QueueView>("manual");
  const [statusFilter, setStatusFilter] = useState<CreditProposalStatus | null>(() => parseInitialStatusFilter(initialStatusFilter));
  const [slaFilter, setSlaFilter] = useState<SlaFilter | null>(() => parseInitialSlaFilter(initialSlaFilter));
  const [search, setSearch] = useState("");
  const [searchDraft, setSearchDraft] = useState("");
  const [amount, setAmount] = useState<AmountFilter>("all");
  const [score, setScore] = useState<ScoreFilter>("all");
  const [kyc, setKyc] = useState<KycFilter>("all");
  const [period, setPeriod] = useState<PeriodFilter>(initialPeriod === "today" || initialPeriod === "month" || initialPeriod === "year" ? initialPeriod : "all");
  const [pageState, setPageState] = useState({ key: "", page: 1 });
  const [date, setDate] = useState(defaultQueueDate);
  const [slaOrder, setSlaOrder] = useState<"recent" | "oldest" | null>(null);

  const filterKey = JSON.stringify([activeView, amount, date, kyc, period, score, search, slaFilter, statusFilter]);
  const page = pageState.key === filterKey ? pageState.page : 1;
  const setPage = (nextPage: number) => setPageState({ key: filterKey, page: nextPage });
  const [result, setResult] = useState<{ key: string; content: CreditProposal[]; totalElements: number; totalPages: number; last: boolean } | null>(null);
  const [failure, setFailure] = useState<{ key: string; message: string } | null>(null);
  const requestKey = slaOrder ? `${filterKey}:all` : `${filterKey}:${page}`;
  useEffect(() => {
    const controller = new AbortController();
    const loadAll = requestKey.endsWith(":all");
    const requestPage = loadAll ? 1 : Number(requestKey.slice(requestKey.lastIndexOf(":") + 1));
    const [view, amount, date, kyc, period, score, search, sla, status] = JSON.parse(filterKey) as string[];
    async function fetchPage(requestPage: number, size: number) {
        const params = queueQuery({ page: requestPage, size, view, amount, date, kyc, period, score, search, sla, status });
        const response = await fetch("/api/admin/carta-credito", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.fromEntries(new URLSearchParams(params))), signal: controller.signal, cache: "no-store" });
        if (!response.ok) throw new Error(response.status === 401 ? "Sessão expirada. Entre novamente." : "Não foi possível carregar as solicitações.");
        const data = await response.json() as { content: CartaCreditoLike[]; totalElements: number; totalPages: number; last: boolean };
        if (!Array.isArray(data.content) || typeof data.totalElements !== "number" || typeof data.totalPages !== "number" || typeof data.last !== "boolean") throw new Error("Resposta de paginação inválida.");
        return data;
    }
    (async () => {
        const data = await fetchPage(requestPage, loadAll ? 100 : 25);
        const content = [...data.content];
        if (loadAll) {
          for (let nextPage = 2; nextPage <= data.totalPages; nextPage++) {
            content.push(...(await fetchPage(nextPage, 100)).content);
          }
        }
        setResult({ ...data, content: content.map((item) => mapCartaCreditoToCreditProposal(item)), totalPages: loadAll ? Math.ceil(data.totalElements / 25) : data.totalPages, key: requestKey });
        setFailure(null);
      })()
      .catch((err: unknown) => { if (!controller.signal.aborted) setFailure({ key: requestKey, message: err instanceof Error ? err.message : "Erro ao carregar solicitações." }); });
    return () => controller.abort();
  }, [filterKey, requestKey]);
  const error = failure?.key === requestKey ? failure.message : null;
  const current = result?.key === requestKey ? result : null;
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, []);
  const sortedProposals = (current?.content ?? []).map((proposal) => ({
    ...proposal,
    slaMinutes: now !== null && proposal.slaStartedAt
      ? getBusinessMinutes(new Date(proposal.slaStartedAt), new Date(now))
      : proposal.slaMinutes,
  })).sort((a, b) => {
    if (!slaOrder) return b.slaMinutes - a.slaMinutes;
    if (!a.slaStartedAt || !b.slaStartedAt) return Number(!a.slaStartedAt) - Number(!b.slaStartedAt);
    const difference = new Date(b.slaStartedAt).getTime() - new Date(a.slaStartedAt).getTime();
    return slaOrder === "recent" ? difference : -difference;
  });
  const filteredProposals = slaOrder ? sortedProposals.slice((page - 1) * 25, page * 25) : sortedProposals;
  const criticalSla = filteredProposals.filter((proposal) => proposal.slaMinutes > 45).length;
  const header = getQueueHeader({ activeView, statusFilter, slaFilter, period, count: current?.totalElements ?? 0 });

  function clearFilters() {
    setActiveView("manual");
    setStatusFilter(null);
    setSlaFilter(null);
    setSearch("");
    setSearchDraft("");
    setAmount("all");
    setScore("all");
    setKyc("all");
    setPeriod("all");
    setPage(1);
    setDate(defaultQueueDate);
    window.history.replaceState(null, "", "/dashboard/credito/solicitacoes#propostas-hoje");
  }

  function selectView(view: QueueView) {
    setActiveView(view);
    setStatusFilter(null);
    setSlaFilter(null);
    window.history.replaceState(null, "", "/dashboard/credito/solicitacoes#propostas-hoje");
  }

  function applySearch() {
    setSearch(searchDraft.trim());
    setPage(1);
    const results = document.getElementById("propostas-hoje");
    results?.focus({ preventScroll: true });
    results?.scrollIntoView({ block: "start" });
  }

  function applyPeriod(nextPeriod: PeriodFilter) {
    setPeriod(nextPeriod);
    setStatusFilter(null);
    setSlaFilter(null);
    window.history.replaceState(null, "", "/dashboard/credito/solicitacoes#propostas-hoje");
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
        <h1 className="text-2xl font-semibold text-slate-950">
          Crédito <span className="text-base font-normal text-muted-foreground">| Solicitações</span>
        </h1>
        <div className="flex flex-wrap items-center gap-2 rounded-[10px] border bg-white p-1.5 shadow-sm">
          {periodShortcuts.map((option) => {
            const active = period === option.key;
            return (
              <Button
                key={option.key}
                type="button"
                variant={active ? "default" : "ghost"}
                size="sm"
                className={`rounded-[10px] normal-case tracking-normal ${active ? "bg-[var(--brand-accent)] text-white hover:bg-[var(--brand-accent)]/90" : "text-slate-600"}`}
                onClick={() => applyPeriod(option.key)}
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
              applySearch();
            }}
          >
            <label className="grid min-w-[220px] flex-[1.4] gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Buscar</span>
              <span className="relative block">
                <Input
                  value={searchDraft}
                  onChange={(event) => setSearchDraft(event.target.value)}
                  placeholder="Nº da proposta, nome, CPF ou e-mail"
                  autoComplete="off"
                  aria-label="Buscar por número da proposta, nome, CPF ou e-mail"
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

            <FilterSelect label="Fila" value={statusFilter || slaFilter ? "" : activeView} onChange={(value) => { if (value) selectView(value as QueueView); }}>
              {statusFilter || slaFilter ? <option value="">Filtro do funil</option> : null}
              {queueViews.map((view) => (
                <option key={view.key} value={view.key}>{view.label}</option>
              ))}
            </FilterSelect>

            <FilterSelect label="Valor" value={amount} onChange={(value) => setAmount(value as AmountFilter)}>
              <option value="all">Todos</option>
              <option value="low">Até R$ 10 mil</option>
              <option value="mid">R$ 10 mil a R$ 50 mil</option>
              <option value="high">Acima de R$ 50 mil</option>
            </FilterSelect>

            <FilterSelect label="Score" value={score} onChange={(value) => setScore(value as ScoreFilter)}>
              <option value="all">Todos</option>
              <option value="high">Baixo risco</option>
              <option value="medium">Médio risco</option>
              <option value="low">Alto risco</option>
            </FilterSelect>

            <FilterSelect label="KYC/OCR" value={kyc} onChange={(value) => setKyc(value as KycFilter)}>
              <option value="all">Todos</option>
              <option value="validated">Validado</option>
              <option value="divergent">Divergente</option>
              <option value="pending">Pendente</option>
            </FilterSelect>

            <label className="grid min-w-[140px] flex-1 gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Data</span>
              <Input
                type="date"
                value={date}
                aria-label="Data"
                onChange={(event) => {
                  setDate(event.target.value);
                  setPeriod("custom");
                }}
                className="h-8 bg-white text-sm normal-case tracking-normal"
              />
            </label>

            <div className="flex items-center gap-2">
              <Button type="submit" className="h-8 bg-[var(--brand-accent)] px-3 text-sm text-white normal-case tracking-normal hover:bg-[var(--brand-accent)]/90">Buscar</Button>
              <Button type="button" variant="outline" onClick={clearFilters} className="h-8 bg-white px-3 text-sm normal-case tracking-normal">Limpar</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="credit-ui space-y-6">
      {children}
    <Card id="propostas-hoje" tabIndex={-1} aria-labelledby="propostas-hoje-titulo" className="credit-panel legacy-list-panel scroll-mt-5 overflow-hidden rounded-[14px] py-0">
      <CardHeader className="border-b bg-white px-7 py-6">
          <div className="flex w-full flex-wrap items-center justify-between gap-4">
            <div className="grid min-w-0 gap-2">
              <CardTitle id="propostas-hoje-titulo" className="flex items-center gap-3 text-xl text-slate-950">
                <span className="grid size-9 place-items-center rounded-md bg-orange-50 text-[var(--brand-accent)] ring-1 ring-orange-200"><FileSearch className="size-4" /></span>
                {header.title}
              </CardTitle>
              <CardDescription>{header.description}</CardDescription>
            </div>
            <CreditExportActions
              proposals={filteredProposals}
              totalPages={current?.totalPages ?? 0}
              ready={Boolean(current)}
              label={header.title}
              brand={brand}
              filters={{ view: activeView, amount, date, kyc, period, score, search, sla: slaFilter, status: statusFilter }}
            />
          </div>
      </CardHeader>
      <CardContent className="space-y-5 p-5 sm:p-6">
        <div className="rounded-md border border-slate-200 bg-white p-3 shadow-[0_8px_22px_rgba(15,23,42,.04)] sm:p-4">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
            <label className="relative block min-w-0 xl:w-[360px] xl:shrink-0 2xl:w-[390px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={searchDraft}
                onChange={(event) => {
                  const value = event.target.value;
                  setSearchDraft(value);
                  setSearch(value);
                }}
                placeholder="Nº da proposta, nome, CPF ou e-mail"
                aria-label="Buscar por número da proposta, nome, CPF ou e-mail"
                className="h-10 rounded-md border-slate-200 bg-white pl-9 text-sm font-medium normal-case tracking-normal shadow-sm"
              />
            </label>

            <div className="grid min-w-0 flex-1 gap-1 rounded-md bg-slate-100 p-1 sm:grid-cols-2 xl:grid-cols-4">
              {queueViews.map((view) => {
                const active = !statusFilter && !slaFilter && activeView === view.key;
                return (
                  <Button
                    key={view.key}
                    type="button"
                    variant={active ? "default" : "ghost"}
                    size="sm"
                    onClick={() => selectView(view.key)}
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
          <div className="grid min-w-0 gap-2 sm:grid-cols-2 lg:grid-cols-[158px_180px_158px_158px_158px_auto] lg:items-end xl:grid-cols-[162px_184px_162px_162px_162px_auto]">
            <FilterSelect variant="queue" label="Período" value={period} onChange={(value) => setPeriod(value as PeriodFilter)}>
              <option value="all">Todas as datas</option>
              <option value="today">Hoje</option>
              <option value="week">Semana</option>
              <option value="month">Mês</option>
              <option value="year">Ano</option>
              <option value="custom">Por data</option>
            </FilterSelect>

            <label className="grid min-w-0 gap-1 text-[11px] font-black uppercase tracking-wide text-[var(--brand-accent)]">
              Data
              <Input
                type="date"
                value={date}
                onChange={(event) => {
                  setDate(event.target.value);
                  setPeriod("custom");
                }}
                className="h-10 rounded-md border-slate-200 bg-white px-3 text-sm font-semibold normal-case tracking-normal shadow-sm"
              />
            </label>

            <FilterSelect variant="queue" label="Valor" value={amount} onChange={(value) => setAmount(value as AmountFilter)}>
              <option value="all">Todos</option>
              <option value="low">Até R$ 10 mil</option>
              <option value="mid">R$ 10 mil a R$ 50 mil</option>
              <option value="high">Acima de R$ 50 mil</option>
            </FilterSelect>

            <FilterSelect variant="queue" label="Score" value={score} onChange={(value) => setScore(value as ScoreFilter)}>
              <option value="all">Todos</option>
              <option value="high">Baixo risco</option>
              <option value="medium">Médio risco</option>
              <option value="low">Alto risco</option>
            </FilterSelect>

            <FilterSelect variant="queue" label="KYC/OCR" value={kyc} onChange={(value) => setKyc(value as KycFilter)}>
              <option value="all">Todos</option>
              <option value="validated">Validado</option>
              <option value="divergent">Divergente</option>
              <option value="pending">Pendente</option>
            </FilterSelect>

            <Button type="button" variant="outline" onClick={clearFilters} className="h-10 w-full rounded-md border-slate-200 bg-white px-3 text-sm font-bold text-slate-700 hover:border-orange-200 hover:bg-orange-50 hover:text-[var(--brand-accent)] sm:w-auto lg:w-[124px]">
              <X className="size-4" />
              Limpar
            </Button>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2 text-xs font-semibold text-slate-500 lg:shrink-0">
            <span className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5">
              <Filter className="size-3.5" />
              {current?.totalElements ?? 0} {current?.totalElements === 1 ? "proposta encontrada" : "propostas encontradas"}
            </span>
            <span className={criticalSla ? "inline-flex h-10 items-center gap-2 rounded-md border border-red-200 bg-red-50 px-2.5 text-red-700" : "inline-flex h-10 items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 text-slate-500"}>
              <BellRing className={criticalSla ? "size-3.5 animate-pulse" : "size-3.5"} />
              {criticalSla} SLA crítico nesta página
            </span>
          </div>
          </div>
        </div>

        <div className="overflow-hidden rounded-[10px] border border-slate-200">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead aria-label="Número da proposta">P.Nº</TableHead>
              <TableHead>Origem</TableHead>
              <TableHead>Nome</TableHead>
              <TableHead>CPF/CNPJ</TableHead>
              <TableHead>E-mail</TableHead>
              <TableHead>Produto</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Valor</TableHead>
              <TableHead>Parcelas</TableHead>
              <TableHead aria-sort={slaOrder === "recent" ? "descending" : slaOrder === "oldest" ? "ascending" : "none"}>
                <button type="button" onClick={() => { setSlaOrder((order) => order === "recent" ? "oldest" : "recent"); setPage(1); }} className="inline-flex items-center gap-1 hover:text-slate-900" aria-label={`Ordenar SLA: ${slaOrder === "recent" ? "mais antigos primeiro" : "mais recentes primeiro"}`}>
                  SLA {slaOrder === "recent" ? <ArrowDown className="size-3.5" aria-hidden="true" /> : slaOrder === "oldest" ? <ArrowUp className="size-3.5" aria-hidden="true" /> : <ArrowUpDown className="size-3.5" aria-hidden="true" />}
                </button>
              </TableHead>
              <TableHead className="text-right">Ação</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredProposals.map((proposal) => (
              <TableRow key={proposal.id} className="group">
                <TableCell className="font-semibold tabular-nums text-slate-950">{proposal.id}</TableCell>
                <TableCell>
                  <div className="font-semibold">{formatLeadSource(proposal.leadSource)}</div>
                  <div className="text-xs text-muted-foreground">{proposal.channel}</div>
                </TableCell>
                <TableCell className="font-semibold text-slate-950">{proposal.customerName}</TableCell>
                <TableCell className="font-medium text-slate-700">{proposal.taxNumber}</TableCell>
                <TableCell className="max-w-[260px] truncate text-slate-700" title={proposal.email}>{proposal.email}</TableCell>
                <TableCell className="font-semibold text-slate-800">{proposal.product}</TableCell>
                <TableCell>
                  <Badge variant="outline" className={statusClassNames[proposal.status]}>{statusLabels[proposal.status]}</Badge>
                </TableCell>
                <TableCell className="font-semibold tabular-nums">{formatCurrency(proposal.requestedAmount)}</TableCell>
                <TableCell className="font-semibold tabular-nums">{proposal.installments}x</TableCell>
                <TableCell>
                  <span title="Tempo útil desde a entrada da proposta (dias úteis, 08h–18h)" className={proposal.slaMinutes > 45 ? "inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-1 font-semibold text-red-700" : "font-semibold text-slate-800"}>
                    {proposal.slaMinutes > 45 ? <BellRing className="size-3 animate-pulse" /> : null}
                    {proposal.slaStartedAt === null ? "Indisponível" : formatSlaDuration(proposal.slaMinutes)}
                  </span>
                  <div className="mt-1 whitespace-nowrap text-xs text-muted-foreground">
                    {proposal.slaStartedAt ? `Entrada: ${proposal.createdAt} (Brasília)` : "Entrada não informada"}
                  </div>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-1.5">
                    <Button asChild size="icon" variant="outline" className="size-8 rounded-md bg-white text-slate-600 opacity-85 transition group-hover:border-orange-200 group-hover:bg-orange-50 group-hover:text-[var(--brand-accent)] group-hover:opacity-100" title="Visualizar proposta">
                      <Link href={`/dashboard/credito/solicitacoes/${proposal.id}`} aria-label={`Visualizar ${proposal.id}`}>
                        <ProposalNavigationIndicator />
                      </Link>
                    </Button>
                    <Button type="button" size="icon" variant="outline" className="size-8 rounded-md bg-white text-slate-600 opacity-85 transition group-hover:border-orange-200 group-hover:bg-orange-50 group-hover:text-[var(--brand-accent)] group-hover:opacity-100" title="Mais ações" aria-label={`Mais ações de ${proposal.id}`}>
                      <MoreHorizontal className="size-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {current && !filteredProposals.length && (
              <TableRow>
                <TableCell colSpan={11} className="py-10 text-center text-sm text-muted-foreground">
                  Nenhuma proposta encontrada com os filtros selecionados.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        </div>
        {!current && !error && <p role="status">Carregando solicitações...</p>}
        {error && <p role="alert">{error}</p>}
        <div className="flex items-center justify-end gap-3" aria-label="Paginação">
          <Button type="button" variant="outline" disabled={page <= 1 || !current} onClick={() => setPage(page - 1)}>Anterior</Button>
          <span className="text-sm">Página {page} de {Math.max(1, current?.totalPages ?? 0)}</span>
          <Button type="button" variant="outline" disabled={!current || (slaOrder ? page >= current.totalPages : current.last)} onClick={() => setPage(page + 1)}>Próxima</Button>
        </div>
      </CardContent>
    </Card>
      </div>
    </div>
  );
}

function FilterSelect({ label, value, onChange, children, variant = "compact" }: { label: string; value: string; onChange: (value: string) => void; children: React.ReactNode; variant?: "compact" | "queue" }) {
  if (variant === "queue") {
    return (
      <label className="grid min-w-0 gap-1 text-[11px] font-black uppercase tracking-wide text-[var(--brand-accent)]">
        {label}
        <select
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-10 min-w-0 rounded-md border border-slate-200 bg-white px-3 text-sm font-semibold normal-case tracking-normal text-slate-700 shadow-sm outline-none transition focus:border-[var(--brand-accent)] focus:ring-2 focus:ring-orange-100"
        >
          {children}
        </select>
      </label>
    );
  }

  return (
    <label className="grid min-w-[150px] flex-1 gap-1">
      <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-8 min-w-0 rounded-md border border-slate-200 bg-white px-2 text-sm normal-case tracking-normal text-slate-700 outline-none transition focus:border-[var(--brand-accent)] focus:ring-2 focus:ring-orange-100"
      >
        {children}
      </select>
    </label>
  );
}

function formatLeadSource(value: CreditProposal["leadSource"]) {
  if (value === "LP") return "Landing Page";
  if (value === "IB") return "Internet Bank";
  return value;
}

function isCreditProposalStatus(value: string | null): value is CreditProposalStatus {
  return Boolean(value && value in statusLabels);
}

function isSlaFilter(value: string | null): value is SlaFilter {
  return value === "high" || value === "medium" || value === "low";
}

function parseInitialStatusFilter(status?: string | null): CreditProposalStatus | null {
  const value = status ?? null;
  return isCreditProposalStatus(value) ? value : null;
}

function parseInitialSlaFilter(sla?: string | null): SlaFilter | null {
  const value = sla ?? null;
  return isSlaFilter(value) ? value : null;
}

function getQueueHeader({
  activeView,
  statusFilter,
  slaFilter,
  period,
  count,
}: {
  activeView: QueueView;
  statusFilter: CreditProposalStatus | null;
  slaFilter: SlaFilter | null;
  period: PeriodFilter;
  count: number;
}) {
  const periodLabel = {
    all: "em todas as datas",
    today: "hoje",
    week: "na semana",
    month: "no mês",
    year: "no ano",
    custom: "na data selecionada",
  }[period];

  if (statusFilter) {
    return {
      title: statusLabels[statusFilter],
      description: `${count} ${count === 1 ? "solicitação encontrada" : "solicitações encontradas"} para esta etapa do funil ${periodLabel}.`,
    };
  }

  if (slaFilter) {
    const title = {
      high: "SLA alto risco",
      medium: "SLA médio risco",
      low: "SLA baixo risco",
    }[slaFilter];
    return {
      title,
      description: `${count} ${count === 1 ? "solicitação em urgência" : "solicitações em urgência"} ${periodLabel}.`,
    };
  }

  const currentView = queueViews.find((view) => view.key === activeView);
  return {
    title: currentView?.label ?? "Propostas hoje",
    description: `${count} ${count === 1 ? "lead" : "leads"} de LP, Site, IB, Agentes e parceiros ${periodLabel}.`,
  };
}
