import type { ReactNode } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowUpRight, BadgeDollarSign, BellRing, Clock3, Inbox, ShieldCheck, TrendingUp, Users } from "lucide-react";

import { AdminShell } from "@/components/admin-shell";
import { CriticalSlaSound } from "@/components/critical-sla-sound";
import { CreditWorkQueue } from "@/components/credit-work-queue";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatSlaDuration, formatCurrency, formatPercent, mapCartaCreditoToCreditProposal } from "@/lib/credit-proposals";
import { getBrand } from "@/lib/brand";
import { getCartaCreditoMonthlyCount, getCartaCreditoStats } from "@/lib/server-api";

const proposalCountFormat = new Intl.NumberFormat("pt-BR");

type CreditRequestsSearchParams = Promise<{
  status?: string | string[];
  sla?: string | string[];
  period?: string | string[];
}>;

export default async function CreditRequestsPage({ searchParams }: { searchParams: CreditRequestsSearchParams }) {
  const query = await searchParams;
  const statusFilter = firstQueryValue(query.status);
  const slaFilter = firstQueryValue(query.sla);
  const periodFilter = firstQueryValue(query.period);
  const brand = await getBrand();
  const exportBrand = { shortName: brand.shortName, logoOfficial: brand.logoOfficial };
  const [stats, monthlyCount] = await Promise.all([
    getCartaCreditoStats().catch(() => null),
    getCartaCreditoMonthlyCount().catch(() => null),
  ]);
  if (!stats) {
    return (
      <AdminShell>
        <CreditWorkQueue brand={exportBrand} initialStatusFilter={statusFilter} initialSlaFilter={slaFilter} initialPeriod={periodFilter}>
          <p role="alert">Não foi possível carregar os indicadores de crédito.</p>
        </CreditWorkQueue>
      </AdminShell>
    );
  }
  const totalRequested = Number(stats.totalRequested);
  const totalApproved = Number(stats.totalApproved);
  const manualQueue = stats.pending;
  const avgSla = stats.averageSla;
  const approvalRate = stats.total ? (stats.approved / stats.total) * 100 : 0;
  const proposalStages = [
    { label: "Pendentes", total: stats.pending },
    { label: "Aprovadas", total: stats.approved },
    { label: "Reprovadas", total: stats.rejected },
    { label: "Canceladas", total: stats.cancelled },
  ];
  const topClients = (stats.top ?? []).map((item) => {
    const proposal = mapCartaCreditoToCreditProposal(item);
    return { id: proposal.id, name: proposal.customerName, volume: formatCurrency(proposal.requestedAmount), status: item.status };
  });

  return (
    <AdminShell>
      <CreditWorkQueue
        key={`${statusFilter ?? "view"}:${slaFilter ?? "queue"}:${periodFilter ?? "all"}`}
        brand={exportBrand}
        initialPeriod={periodFilter}
        initialStatusFilter={statusFilter}
        initialSlaFilter={slaFilter}
      >
        <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          <KpiCard
            href="/dashboard/credito/solicitacoes?period=today#propostas-hoje"
            tone="slate"
            icon={<Inbox className="size-4" />}
            label="Propostas hoje"
            value={proposalCountFormat.format(stats.today)}
            secondary={monthlyCount === null ? "Mês atual: indisponível" : `Mês atual: ${proposalCountFormat.format(monthlyCount)}`}
            detail="Abrir leads do dia"
          />
          <KpiCard tone="green" icon={<ShieldCheck className="size-4" />} label="Aprovação" value={formatPercent(approvalRate)} detail={`${stats.approved} aprovadas`} />
          <KpiCard tone="amber" icon={<Clock3 className="size-4" />} label="SLA médio" value={formatSlaDuration(avgSla)} detail={`${manualQueue} casos em fila`} />
          <KpiCard tone="slate" icon={<BadgeDollarSign className="size-4" />} label="Solicitado" value={formatCurrency(totalRequested)} detail="Volume informado pela API" />
          <KpiCard tone="green" icon={<ArrowUpRight className="size-4" />} label="Aprovado" value={formatCurrency(totalApproved)} detail="Volume aprovado" />
        </section>

        <section className="grid gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(360px,.55fr)]">
          <FunnelPanel proposalStages={proposalStages} />
          <AlertsPanel criticalSla={stats.criticalSla} />
        </section>

        <ChartCard icon={<Users className="size-4" />} title="Top clientes por volume" detail="Maiores solicitações informadas pela API">
          <TopClientsTable clients={topClients} />
        </ChartCard>
      </CreditWorkQueue>
    </AdminShell>
  );
}

function firstQueryValue(value?: string | string[]) {
  return Array.isArray(value) ? value[0] : value ?? null;
}

const kpiTones = {
  green: { shell: "border-emerald-100 bg-emerald-50", text: "text-emerald-800", value: "text-emerald-700", color: "#059669" },
  amber: { shell: "border-amber-200 bg-amber-50", text: "text-amber-800", value: "text-amber-800", color: "#d97706" },
  slate: { shell: "border-slate-200 bg-slate-50", text: "text-slate-500", value: "text-slate-900", color: "#64748b" },
} as const;

function KpiCard({ href, icon, label, value, detail, tone, secondary }: { href?: string; icon: ReactNode; label: string; value: string; detail: string; tone: keyof typeof kpiTones; secondary?: string }) {
  const styles = kpiTones[tone];
  const content = (
    <div className={`flex h-full flex-col rounded-xl border p-4 transition hover:-translate-y-0.5 hover:border-[var(--brand-accent)] ${styles.shell}`}>
      <p className={`flex items-center gap-2 text-xs ${styles.text}`}>{icon}{label}</p>
      <p className={`mt-2 text-xl font-semibold leading-tight tracking-tight ${styles.value}`}>{value}</p>
      {secondary && <p className={`mt-2 text-sm font-medium tabular-nums ${styles.value}`}>{secondary}</p>}
      <p className={`mt-auto truncate pt-3 text-xs ${styles.text}`}>{detail}</p>
    </div>
  );

  if (!href) return content;
  return <Link href={href} className="block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-accent)]">{content}</Link>;
}

function FunnelPanel({ proposalStages }: { proposalStages: Array<{ label: string; total: number }> }) {
  const stageLinks = ["manual_review", "signature", "rejected", null];
  return (
    <Card className="credit-panel overflow-hidden py-0">
      <CardHeader className="credit-panel-header border-b">
        <CardTitle className="flex items-center gap-2 text-base text-slate-950">
          <span className="credit-icon"><TrendingUp className="size-4" /></span>
          Funil de originação
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-5 p-5 md:grid-cols-2 xl:grid-cols-3">
        {proposalStages.map((stage, index) => (
          <Link key={stage.label} href={stageLinks[index] ?? "/dashboard/credito/solicitacoes#propostas-hoje"} className="group rounded-md border bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-orange-200 hover:bg-orange-50/40 hover:shadow-md">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-black uppercase tracking-wide text-slate-500">Etapa {index + 1}</p>
                <p className="mt-1 text-sm font-semibold text-slate-950 group-hover:text-[var(--brand-accent)]">{stage.label}</p>
              </div>
              <strong className="text-2xl tabular-nums text-slate-950">{stage.total}</strong>
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-sm bg-slate-100">
              <div className="h-full rounded-sm bg-[linear-gradient(90deg,var(--credit-brand-accent,#e25700),var(--credit-brand-end,#f59e0b))] transition-all duration-500" style={{ width: `${Math.max(12, stage.total)}%` }} />
            </div>
          </Link>
        ))}
      </CardContent>
    </Card>
  );
}

function AlertsPanel({ criticalSla }: { criticalSla: number }) {
  const hasCriticalSla = criticalSla > 0;

  return (
    <Card className="credit-panel overflow-hidden border-orange-200 bg-orange-50/35 py-0">
      <CriticalSlaSound active={hasCriticalSla} />
      <CardHeader className="border-b border-orange-100 bg-orange-50">
        <CardTitle className="flex items-center gap-2 text-base text-orange-900">
          <AlertTriangle className="size-4" />
          Alertas e exceções
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3 p-4 text-sm">
        <Link
          href="/dashboard/credito/solicitacoes?sla=high#propostas-hoje"
          className={hasCriticalSla
            ? "critical-sla-alert flex items-center justify-between rounded-md border border-red-300 bg-red-50 p-3 text-red-700 shadow-[0_0_0_3px_rgba(220,38,38,.08)] transition hover:-translate-y-0.5 hover:bg-red-50 hover:shadow-md"
            : "flex items-center justify-between rounded-md border border-red-200 bg-white p-3 text-red-700 transition hover:-translate-y-0.5 hover:bg-red-50 hover:shadow-sm"}
          aria-live={hasCriticalSla ? "polite" : undefined}
        >
          <span className="inline-flex items-center gap-2 font-semibold">
            <span className={hasCriticalSla ? "critical-sla-bell" : ""}>
              <BellRing className="size-4" />
            </span>
            SLA crítico
          </span>
          <strong>{criticalSla}</strong>
        </Link>
        <AlertItem href="/dashboard/credito/solicitacoes?sla=medium#propostas-hoje" tone="yellow" title="SLA médio risco" detail="Casos entre 20 e 44 min para priorização da mesa." />
        <AlertItem href="/dashboard/credito/solicitacoes?sla=low#propostas-hoje" tone="green" title="SLA baixo risco" detail="Casos dentro da operação normal de atendimento." />
      </CardContent>
    </Card>
  );
}

function AlertItem({ href, tone, title, detail }: { href: string; tone: "green" | "yellow"; title: string; detail: string }) {
  const toneClass = tone === "green"
    ? "border-emerald-200 text-emerald-800 hover:bg-emerald-50"
    : "border-amber-200 text-amber-800 hover:bg-amber-50";

  return (
    <Link href={href} className={`rounded-md border bg-white p-3 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${toneClass}`}>
      <p className="font-semibold">{title}</p>
      <p className="mt-1 text-xs opacity-80">{detail}</p>
    </Link>
  );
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

function TopClientsTable({ clients }: { clients: Array<{ id: string; name: string; volume: string; status: string }> }) {
  return (
    <div className="overflow-hidden rounded-md border">
      <div className="grid grid-cols-[minmax(0,1fr)_120px_100px] bg-slate-50 px-4 py-3 text-xs font-black uppercase tracking-wide text-slate-500">
        <span>Cliente</span>
        <span>Volume</span>
        <span>Status</span>
      </div>
      {clients.map((client) => (
        <div key={client.id} className="grid grid-cols-[minmax(0,1fr)_120px_100px] items-center border-t px-4 py-3 text-sm">
          <span className="truncate font-semibold text-slate-950">{client.name}</span>
          <span className="font-semibold tabular-nums text-slate-700">{client.volume}</span>
          <span className="w-fit rounded-md border border-orange-200 bg-orange-50 px-2 py-1 text-xs font-bold text-[var(--brand-accent)]">{client.status}</span>
        </div>
      ))}
    </div>
  );
}
