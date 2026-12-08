"use client";

import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Banknote, CalendarDays, CheckCircle2, ClipboardCopy, CreditCard, FileText, ReceiptText, ShieldCheck, TrendingUp } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { CcbInstallment, CcbPaymentMethod, CcbReceivable } from "@/lib/ccb-receivables";
import { getCcbPendingAmount, getCcbProgress, getCcbReturnedAmount } from "@/lib/ccb-receivables";
import { formatCurrency } from "@/lib/credit-proposals";

const installmentLabels: Record<CcbInstallment["status"], string> = {
  paid: "Paga",
  open: "Aberta",
  overdue: "Vencida",
  reversed: "Estornada",
};

const methodLabels: Record<CcbPaymentMethod, string> = {
  pix: "PIX",
  boleto: "Boleto",
  ted: "TED",
  manual: "Baixa manual",
};

export function CcbReceivableDetail({ receivable }: { receivable: CcbReceivable }) {
  const [item, setItem] = useState(receivable);
  const [selectedInstallmentId, setSelectedInstallmentId] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<CcbPaymentMethod>("pix");
  const available = item.financialDataAvailable !== false;
  const returned = getCcbReturnedAmount(item);
  const pending = getCcbPendingAmount(item);
  const progress = getCcbProgress(item);
  const overdue = item.installments.filter((installment) => installment.status === "overdue");
  const paid = item.installments.filter((installment) => installment.status === "paid");
  const open = item.installments.filter((installment) => installment.status === "open" || installment.status === "overdue");
  const selectedInstallment = item.installments.find((installment) => installment.id === selectedInstallmentId) ?? null;

  const cashflow = useMemo(() => item.installments.map((installment) => ({
    label: `P${installment.number}`,
    amount: installment.amount,
    paid: installment.status === "paid",
    overdue: installment.status === "overdue",
  })), [item.installments]);

  function openPaymentDialog(installmentId: string) {
    setSelectedInstallmentId(installmentId);
    setPaymentMethod("pix");
  }

  function markInstallmentAsPaid() {
    if (!selectedInstallmentId) return;
    const today = new Date().toISOString().slice(0, 10);
    setItem((current) => {
      const installments = current.installments.map((installment) => {
        if (installment.id !== selectedInstallmentId) return installment;
        return { ...installment, status: "paid" as const, paidAt: today, paidBy: paymentMethod, boletoCode: null };
      });
      return {
        ...current,
        installments,
        status: installments.every((installment) => installment.status === "paid") ? "settled" : current.status === "delinquent" && !installments.some((installment) => installment.status === "overdue") ? "active" : current.status,
      };
    });
    setSelectedInstallmentId(null);
  }

  return (
    <div className="space-y-6">
      <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        <MetricCard icon={<Banknote className="size-4" />} label="Valor liberado" value={available ? formatCurrency(item.approvedAmount) : "—"} detail={available ? "Desembolso confirmado" : "Valor não informado pela API"} />
        <MetricCard icon={<CheckCircle2 className="size-4" />} label="Retornado" value={available ? formatCurrency(returned) : "—"} detail={available ? `${paid.length} parcelas pagas` : "Não informado pela API"} />
        <MetricCard icon={<ReceiptText className="size-4" />} label="Em aberto" value={available ? formatCurrency(pending) : "—"} detail={available ? `${open.length} boletos pendentes` : "Não informado pela API"} />
        <MetricCard icon={<TrendingUp className="size-4" />} label="Progresso" value={available ? `${progress}%` : "—"} detail="Retorno financeiro" />
        <MetricCard icon={<ShieldCheck className="size-4" />} label="Vencidas" value={available ? String(overdue.length) : "—"} detail="Prioridade de cobrança" tone={overdue.length ? "red" : "orange"} />
      </section>

      <section className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_410px]">
        <div className="space-y-5">
          <Card className="credit-panel overflow-hidden py-0">
            <CardHeader className="credit-panel-header border-b">
              <CardTitle className="flex items-center gap-2 text-base text-slate-950">
                <span className="credit-icon"><CreditCard className="size-4" /></span>
                Dados da CCB
              </CardTitle>
              <CardDescription>Contrato aprovado/desembolsado e acompanhado internamente pela instituição.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-3">
              <InfoTile label="Número CCB" value={item.ccbNumber} />
              <InfoTile label="Proposta origem" value={item.proposalId} />
              <InfoTile label="Produto" value={item.product} />
              <InfoTile label="Cliente" value={item.customerName} />
              <InfoTile label="CPF/CNPJ" value={item.taxNumber} />
              <InfoTile label="Desembolso" value={formatDate(item.disbursedAt)} />
            </CardContent>
          </Card>

          <ChartCard icon={<TrendingUp className="size-4" />} title="Fluxo de retorno" detail="Parcelas pagas, abertas e vencidas">
            {available ? <InstallmentBars items={cashflow} /> : <p className="py-12 text-center text-sm text-slate-500">Parcelas não informadas pela API.</p>}
          </ChartCard>
          <ChartCard icon={<ReceiptText className="size-4" />} title="Resumo da cobrança" detail="Situação dos boletos">
            {available ? <StatusRows paid={paid.length} open={open.length} overdue={overdue.length} total={item.installments.length} /> : <p className="py-12 text-center text-sm text-slate-500">Cobrança não informada pela API.</p>}
          </ChartCard>
        </div>

        <Card className="credit-panel sticky top-5 overflow-hidden py-0">
          <CardHeader className="credit-panel-header border-b">
            <CardTitle className="flex items-center gap-2 text-base text-slate-950">
              <span className="credit-icon"><FileText className="size-4" /></span>
              Parcelas e boletos
            </CardTitle>
            <CardDescription>Fluxo lateral de cobrança com baixa por parcela.</CardDescription>
          </CardHeader>
          <CardContent className="max-h-[520px] space-y-2 overflow-y-auto p-3">
            {!available && <p className="p-4 text-sm text-slate-500">Parcelas e boletos não informados pela API.</p>}
            {item.installments.map((installment) => (
              <InstallmentCard
                key={installment.id}
                installment={installment}
                onOpenPayment={() => openPaymentDialog(installment.id)}
              />
            ))}
          </CardContent>
        </Card>
      </section>

      <Dialog open={Boolean(selectedInstallment)} onOpenChange={(openDialog) => !openDialog && setSelectedInstallmentId(null)}>
        <DialogContent className="w-[360px] max-w-[calc(100%-2rem)] rounded-[8px] p-5">
          <DialogHeader className="gap-1">
            <DialogTitle className="text-lg">Confirmar baixa</DialogTitle>
            <DialogDescription className="text-sm">
              Escolha como a parcela foi paga.
            </DialogDescription>
          </DialogHeader>
          {selectedInstallment ? (
            <div className="space-y-3">
              <div className="rounded-md border bg-slate-50 p-3">
                <p className="text-sm font-bold text-slate-950">Parcela {selectedInstallment.number} · {formatCurrency(selectedInstallment.amount)}</p>
                <p className="mt-1 text-xs font-semibold text-slate-500">Vencimento {formatDate(selectedInstallment.dueDate)}</p>
              </div>
              <label className="grid gap-1 text-[11px] font-black uppercase tracking-wide text-slate-500">
                Método da baixa
                <select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value as CcbPaymentMethod)} className="h-9 rounded-md border border-slate-200 bg-white px-3 pr-9 text-sm font-semibold normal-case tracking-normal text-slate-700">
                  {Object.entries(methodLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
            </div>
          ) : null}
          <DialogFooter className="gap-2 sm:justify-end">
            <DialogClose asChild>
              <Button type="button" variant="outline" size="sm" className="rounded-md">Cancelar</Button>
            </DialogClose>
            <Button type="button" size="sm" onClick={markInstallmentAsPaid} className="rounded-md bg-emerald-600 text-white hover:bg-emerald-700">
              <CheckCircle2 className="size-4" />
              Confirmar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function InstallmentCard({
  installment,
  onOpenPayment,
}: {
  installment: CcbInstallment;
  onOpenPayment: () => void;
}) {
  const canPay = installment.status === "open" || installment.status === "overdue";
  const statusClass = {
    paid: "border-emerald-200 bg-emerald-50 text-emerald-700",
    open: "border-slate-200 bg-slate-50 text-slate-700",
    overdue: "border-red-200 bg-red-50 text-red-700",
    reversed: "border-amber-200 bg-amber-50 text-amber-700",
  }[installment.status];

  return (
    <div className="rounded-md border border-slate-200 bg-slate-50/80 p-3 transition hover:border-orange-200 hover:bg-white">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="truncate text-sm font-bold text-slate-950">Parcela {installment.number}</p>
            <Badge variant="outline" className={statusClass}>{installmentLabels[installment.status]}</Badge>
          </div>
          <p className="mt-1 text-base font-extrabold tabular-nums text-slate-950">{formatCurrency(installment.amount)}</p>
          <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-slate-500"><CalendarDays className="size-3.5" /> {formatDate(installment.dueDate)}</p>
        </div>
        {canPay ? (
          <Button type="button" size="icon" variant="outline" onClick={onOpenPayment} className="size-8 shrink-0 rounded-md bg-white text-slate-600 hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700" title="Marcar como paga" aria-label={`Marcar parcela ${installment.number} como paga`}>
            <CheckCircle2 className="size-4" />
          </Button>
        ) : null}
      </div>
      {installment.boletoCode ? (
        <div className="mt-2 flex items-center gap-2 rounded-sm bg-white px-2 py-1.5">
          <p className="min-w-0 flex-1 truncate font-mono text-[11px] text-slate-500" title={installment.boletoCode}>{installment.boletoCode}</p>
          <ClipboardCopy className="size-3.5 shrink-0 text-slate-400" />
        </div>
      ) : null}
      {installment.status === "paid" ? <p className="mt-2 text-xs font-semibold text-emerald-700">Pago em {formatDate(installment.paidAt)} via {installment.paidBy ? methodLabels[installment.paidBy] : "—"}</p> : null}
    </div>
  );
}

function MetricCard({ icon, label, value, detail, tone = "orange" }: { icon: ReactNode; label: string; value: string; detail: string; tone?: "orange" | "red" }) {
  const iconClass = tone === "red" ? "bg-red-50 text-red-700" : "bg-orange-50 text-[var(--brand-accent)]";
  return (
    <Card className="credit-kpi gap-3 py-4">
      <CardContent className="px-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-[11px] font-bold uppercase tracking-wide text-slate-500">{label}</p>
            <p className="mt-2 text-[clamp(1.15rem,1.45vw,1.55rem)] font-semibold leading-tight tracking-tight text-slate-950">{value}</p>
            <p className="mt-1 truncate text-xs text-slate-500">{detail}</p>
          </div>
          <span className={`grid size-7 shrink-0 place-items-center rounded-md shadow-[inset_0_0_0_1px_rgba(226,87,0,.12)] ${iconClass}`}>{icon}</span>
        </div>
      </CardContent>
    </Card>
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

function InstallmentBars({ items }: { items: Array<{ label: string; amount: number; paid: boolean; overdue: boolean }> }) {
  const max = Math.max(...items.map((item) => item.amount), 1);
  return (
    <div className="grid h-36 grid-cols-[repeat(auto-fit,minmax(46px,1fr))] items-end gap-3 border-b border-slate-200 pb-2">
      {items.map((item) => (
        <div key={item.label} className="grid gap-2 text-center">
          <strong className="text-[11px] tabular-nums text-slate-700">{formatCurrency(item.amount).replace(",00", "")}</strong>
          <div className="mx-auto w-full max-w-[54px] rounded-t-md" style={{ height: `${Math.max(24, (item.amount / max) * 84)}px`, background: item.paid ? "#059669" : item.overdue ? "#dc2626" : "var(--credit-brand-accent,#e25700)" }} />
          <span className="text-[11px] font-semibold text-slate-500">{item.label}</span>
        </div>
      ))}
    </div>
  );
}

function StatusRows({ paid, open, overdue, total }: { paid: number; open: number; overdue: number; total: number }) {
  return (
    <div className="space-y-3">
      <StatusLine label="Pagas" value={paid} total={total} color="#059669" />
      <StatusLine label="Em aberto" value={open} total={total} color="var(--credit-brand-accent,#e25700)" />
      <StatusLine label="Vencidas" value={overdue} total={total} color="#dc2626" />
    </div>
  );
}

function StatusLine({ label, value, total, color }: { label: string; value: number; total: number; color: string }) {
  return (
    <div className="grid gap-1">
      <div className="flex justify-between text-sm font-semibold text-slate-700">
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
      <div className="h-3 overflow-hidden rounded-sm bg-slate-100">
        <div className="h-full rounded-sm" style={{ width: `${total ? (value / total) * 100 : 0}%`, background: color }} />
      </div>
    </div>
  );
}

function InfoTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border bg-white p-3 shadow-sm">
      <p className="text-[11px] font-black uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-2 text-sm font-bold text-slate-950">{value}</p>
    </div>
  );
}

function formatDate(value?: string | null) {
  if (!value) return "—";
  const [year, month, day] = value.split("-");
  return year && month && day ? `${day}/${month}/${year}` : value;
}
