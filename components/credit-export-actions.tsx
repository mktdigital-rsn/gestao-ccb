"use client";

import { useState, type ReactNode } from "react";
import { Download, FileSpreadsheet, FileText, Printer } from "lucide-react";

import { Button } from "@/components/ui/button";
import { queueQuery } from "@/lib/credit-queue-query";
import {
  formatCurrency,
  formatSlaDuration,
  getBusinessMinutes,
  mapCartaCreditoToCreditProposal,
  type CartaCreditoLike,
  type CreditProposal,
  type CreditProposalStatus,
} from "@/lib/credit-proposals";

export type CreditExportBrand = {
  shortName: string;
  logoOfficial: string;
};

export type CreditExportFilters = {
  view: string;
  amount: string;
  date: string;
  kyc: string;
  period: string;
  score: string;
  search: string;
  sla: string | null;
  status: string | null;
};

const statusLabels: Record<CreditProposalStatus, string> = {
  automatic_review: "Análise automática",
  manual_review: "Análise manual",
  pending_documents: "Pendenciado",
  waiting_signature: "Aguardando CCB",
  payment_queue: "Fila de pagamento",
  paid: "Pago",
  rejected: "Recusado",
};

const columns = ["Origem", "Canal", "Nome", "CPF/CNPJ", "E-mail", "Produto", "Proposta", "Status", "Valor", "Parcelas", "SLA", "Entrada"] as const;

export function CreditExportActions({
  proposals,
  totalPages,
  ready,
  label,
  brand,
  filters,
}: {
  proposals: CreditProposal[];
  totalPages: number;
  ready: boolean;
  label: string;
  brand: CreditExportBrand;
  filters: CreditExportFilters;
}) {
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const disabled = !ready || proposals.length === 0 || exporting;
  const filename = `solicitacoes-${sanitizeFilename(label)}-${new Date().toISOString().slice(0, 10)}`;

  async function resolveProposals() {
    if (totalPages <= 1) return proposals;
    const collected: CreditProposal[] = [];
    const seen = new Set<string>();
    const now = Date.now();
    let page = 1;
    let last = false;

    while (!last && page <= 50) {
      const params = queueQuery({ ...filters, page, size: 100 });
      const response = await fetch("/api/admin/carta-credito", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new URLSearchParams(params))),
        cache: "no-store",
      });
      if (!response.ok) {
        throw new Error(response.status === 401 ? "Sessão expirada. Entre novamente." : "Não foi possível exportar as solicitações.");
      }
      const data = await response.json() as { content?: CartaCreditoLike[]; last?: boolean };
      if (!Array.isArray(data.content)) throw new Error("Resposta de exportação inválida.");
      const fresh = data.content.filter((item) => {
        const id = String(item.id);
        if (seen.has(id)) return false;
        seen.add(id);
        return true;
      });
      if (!fresh.length) break;
      collected.push(...fresh.map((item) => withLiveSla(mapCartaCreditoToCreditProposal(item), now)));
      last = data.last === true;
      page += 1;
    }

    if (!last && page > 50) throw new Error("Há solicitações demais para exportar de uma vez. Refine o filtro.");
    return sortBySla(collected);
  }

  async function run(action: (items: CreditProposal[]) => void) {
    setExporting(true);
    setError(null);
    try {
      const items = await resolveProposals();
      if (!items.length) {
        setError("Nenhuma solicitação para exportar.");
        return;
      }
      action(items);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Não foi possível exportar as solicitações.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="grid justify-items-end gap-2">
      <div className="flex flex-wrap items-center justify-end gap-2" aria-label="Exportar solicitações">
        <ActionButton icon={<Printer className="size-4" />} label="Imprimir" tone="slate" disabled={disabled} onClick={() => void run((items) => printProposals(items, brand, label))} />
        <ActionButton icon={<FileText className="size-4" />} label="PDF" tone="red" disabled={disabled} onClick={() => void run((items) => printProposals(items, brand, label))} />
        <ActionButton icon={<Download className="size-4" />} label="CSV" tone="green" disabled={disabled} onClick={() => void run((items) => downloadCsv(items, `${filename}.csv`))} />
        <ActionButton icon={<FileSpreadsheet className="size-4" />} label="XLS" tone="emerald" disabled={disabled} onClick={() => void run((items) => downloadXls(items, brand, label, `${filename}.xls`))} />
      </div>
      {exporting ? <p role="status" className="text-xs font-semibold text-slate-500">Gerando arquivo...</p> : null}
      {error ? <p role="alert" className="text-xs font-semibold text-red-700">{error}</p> : null}
    </div>
  );
}

function ActionButton({
  icon,
  label,
  tone,
  disabled,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  tone: "slate" | "red" | "green" | "emerald";
  disabled?: boolean;
  onClick: () => void;
}) {
  const tones = {
    slate: "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100",
    red: "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100",
    green: "border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100",
    emerald: "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100",
  };

  return (
    <Button type="button" variant="outline" disabled={disabled} className={`rounded-[6px] border font-bold normal-case tracking-normal shadow-sm ${tones[tone]}`} onClick={onClick}>
      <span className="grid size-6 place-items-center rounded-[6px] bg-white/75">{icon}</span>
      {label}
    </Button>
  );
}

function withLiveSla(proposal: CreditProposal, now: number) {
  if (!proposal.slaStartedAt) return proposal;
  return {
    ...proposal,
    slaMinutes: getBusinessMinutes(new Date(proposal.slaStartedAt), new Date(now)),
  };
}

function sortBySla(items: CreditProposal[]) {
  return [...items].sort((a, b) => (b.slaMinutes > 45 ? 1 : 0) - (a.slaMinutes > 45 ? 1 : 0) || b.slaMinutes - a.slaMinutes);
}

function proposalRow(proposal: CreditProposal) {
  return [
    formatLeadSource(proposal.leadSource),
    proposal.channel,
    proposal.customerName,
    proposal.taxNumber,
    proposal.email,
    proposal.product,
    proposal.id,
    statusLabels[proposal.status],
    formatCurrency(proposal.requestedAmount),
    (proposal.installments ? `${proposal.installments}x` : "—"),
    proposal.slaStartedAt === null ? "Indisponível" : formatSlaDuration(proposal.slaMinutes),
    proposal.createdAt,
  ];
}

function printProposals(items: CreditProposal[], brand: CreditExportBrand, label: string) {
  const printWindow = window.open("", "_blank", "width=1120,height=760");
  if (!printWindow) throw new Error("O navegador bloqueou a janela de impressão.");
  printWindow.document.open();
  printWindow.document.write(buildPrintableHtml(items, brand, label));
  printWindow.document.close();
  printWindow.focus();
}

function downloadCsv(items: CreditProposal[], filename: string) {
  const csv = [columns, ...items.map(proposalRow)].map((row) => row.map(escapeCsv).join(";")).join("\n");
  downloadBlob(new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" }), filename);
}

function downloadXls(items: CreditProposal[], brand: CreditExportBrand, label: string, filename: string) {
  downloadBlob(new Blob([buildReportBody(items, brand, label, false)], { type: "application/vnd.ms-excel;charset=utf-8" }), filename);
}

function buildPrintableHtml(items: CreditProposal[], brand: CreditExportBrand, label: string) {
  return `<!doctype html><html><head><meta charset="utf-8"><title>Solicitações de crédito</title><style>${printStyles()}</style></head><body>${buildReportBody(items, brand, label, true)}<script>window.addEventListener("load",function(){setTimeout(function(){window.print()},100)})</script></body></html>`;
}

function buildReportBody(items: CreditProposal[], brand: CreditExportBrand, label: string, includePrintStyles: boolean) {
  const total = items.reduce((sum, proposal) => sum + proposal.requestedAmount, 0);
  const critical = items.filter((proposal) => proposal.slaMinutes > 45).length;
  return `${includePrintStyles ? "" : `<meta charset="utf-8"><style>${printStyles()}</style>`}
    <main>
      <header class="report-header">
        ${renderPrintBrand(brand)}
        <div>
          <h1>Relatório de solicitações de crédito</h1>
          <p>${escapeHtml(brand.shortName)} · ${escapeHtml(label)} · Gerado em ${escapeHtml(new Date().toLocaleString("pt-BR"))}</p>
        </div>
      </header>
      <section class="summary-grid">
        <div><strong>${items.length}</strong><span>Solicitações</span></div>
        <div><strong>${escapeHtml(formatCurrency(total))}</strong><span>Valor solicitado</span></div>
        <div><strong>${critical}</strong><span>SLA crítico</span></div>
      </section>
      <section>
        <h2>Lista exportada</h2>
        <table class="list-table">
          <thead><tr>${columns.map((column) => `<th>${escapeHtml(column)}</th>`).join("")}</tr></thead>
          <tbody>${items.map((proposal) => `<tr>${proposalRow(proposal).map((value) => `<td>${escapeHtml(value)}</td>`).join("")}</tr>`).join("")}</tbody>
        </table>
      </section>
    </main>`;
}

function renderPrintBrand(brand: CreditExportBrand) {
  const normalized = brand.shortName.toLowerCase();
  if (normalized.includes("lotto") || normalized === "gv8 capital") {
    return `<img class="brand-img" src="${escapeHtml(brand.logoOfficial)}" alt="${escapeHtml(brand.shortName)}" />`;
  }
  return `<span class="brand-g8"><img class="brand-img" src="/logo_g8_white.png" alt="G8Pay" /></span>`;
}

function printStyles() {
  return "body{font-family:Arial,sans-serif;color:#0f172a;margin:24px}main{max-width:1080px;margin:0 auto}.report-header{display:flex;align-items:center;gap:16px;border-bottom:1px solid #e2e8f0;padding-bottom:12px;margin-bottom:14px}.brand-img{max-width:132px;max-height:48px;object-fit:contain}.brand-g8{display:grid;place-items:center;width:136px;height:52px;border-radius:8px;background:#0f172a}.brand-g8 .brand-img{max-width:104px;max-height:36px}.report-header h1{font-size:20px;margin:0 0 4px}.report-header p{margin:0;color:#64748b;font-size:12px}section{break-inside:avoid;border:1px solid #e2e8f0;border-radius:8px;margin:0 0 10px;padding:12px}h2{font-size:13px;margin:0 0 8px}table{width:100%;border-collapse:collapse}th,td{border-top:1px solid #e2e8f0;padding:7px;text-align:left;vertical-align:top;font-size:12px}th{color:#475569;background:#f8fafc}td{font-weight:600;word-break:break-word}.summary-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;border:0;padding:0}.summary-grid div{border:1px solid #e2e8f0;border-radius:8px;padding:9px;background:#f8fafc}.summary-grid strong{display:block;font-size:13px;line-height:1.25}.summary-grid span{display:block;margin-bottom:4px;font-size:10px;color:#64748b;text-transform:uppercase;font-weight:700}.list-table th,.list-table td{font-size:10px}@page{size:A4 landscape;margin:10mm}@media print{body{margin:0}section{margin-bottom:8px;padding:10px}th,td{padding:6px;font-size:10px}.report-header{margin-bottom:10px}}";
}

function formatLeadSource(value: CreditProposal["leadSource"]) {
  if (value === "LP") return "Landing Page";
  if (value === "IB") return "Internet Bank";
  return value;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function escapeCsv(value: string) {
  return `"${value.replace(/"/g, '""')}"`;
}

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function sanitizeFilename(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase() || "solicitacoes";
}
