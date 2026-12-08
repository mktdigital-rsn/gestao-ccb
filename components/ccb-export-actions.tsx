"use client";

import { getCcbStatusLabel } from "@/lib/ccb-status";

import type { ReactNode } from "react";
import { Download, FileSpreadsheet, FileText, Printer } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { CcbReceivable, CcbReceivableStatus } from "@/lib/ccb-receivables";
import { getCcbProgress, getCcbReturnedAmount } from "@/lib/ccb-receivables";
import { formatCurrency } from "@/lib/credit-proposals";

export type CcbExportBrand = {
  shortName: string;
  logoOfficial: string;
};

const statusLabels: Record<CcbReceivableStatus, string> = {
  active: "Em cobrança",
  reversed: "Estornada",
  settled: "Quitada",
  delinquent: "Inadimplente",
};

const columns = ["CCB", "Cliente", "CPF/CNPJ", "Produto", "Proposta", "Status", "Retorno", "Valor", "Liberação", "Parcelas"] as const;

export function CcbExportActions({
  items,
  brand,
  label = "CCBs em recebimento",
}: {
  items: CcbReceivable[];
  brand: CcbExportBrand;
  label?: string;
}) {
  const disabled = items.length === 0;
  const filename = `ccbs-${sanitizeFilename(label)}-${new Date().toISOString().slice(0, 10)}`;

  return (
    <div className="flex flex-wrap items-center justify-end gap-2" aria-label="Exportar CCBs">
      <ActionButton icon={<Printer className="size-4" />} label="Imprimir" tone="slate" disabled={disabled} onClick={() => printItems(items, brand, label)} />
      <ActionButton icon={<FileText className="size-4" />} label="PDF" tone="red" disabled={disabled} onClick={() => printItems(items, brand, label)} />
      <ActionButton icon={<Download className="size-4" />} label="CSV" tone="green" disabled={disabled} onClick={() => downloadCsv(items, `${filename}.csv`)} />
      <ActionButton icon={<FileSpreadsheet className="size-4" />} label="XLS" tone="emerald" disabled={disabled} onClick={() => downloadXls(items, brand, label, `${filename}.xls`)} />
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

function itemRow(item: CcbReceivable) {
  const paidCount = item.installments.filter((installment) => installment.status === "paid").length;
  return [
    item.ccbNumber,
    item.customerName,
    item.taxNumber,
    item.product,
    item.proposalId,
    item.providerStatus ? getCcbStatusLabel(item.providerStatus) : statusLabels[item.status],
    item.financialDataAvailable === false ? "Não informado" : `${getCcbProgress(item)}% pago`,
    item.financialDataAvailable === false ? "Não informado" : formatCurrency(item.approvedAmount),
    formatDate(item.disbursedAt),
    item.financialDataAvailable === false ? "Não informado" : `${paidCount}/${item.installments.length}`,
  ];
}

function printItems(items: CcbReceivable[], brand: CcbExportBrand, label: string) {
  const printWindow = window.open("", "_blank", "width=1120,height=760");
  if (!printWindow) throw new Error("O navegador bloqueou a janela de impressão.");
  printWindow.document.open();
  printWindow.document.write(buildPrintableHtml(items, brand, label));
  printWindow.document.close();
  printWindow.focus();
}

function downloadCsv(items: CcbReceivable[], filename: string) {
  const csv = [columns, ...items.map(itemRow)].map((row) => row.map(escapeCsv).join(";")).join("\n");
  downloadBlob(new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" }), filename);
}

function downloadXls(items: CcbReceivable[], brand: CcbExportBrand, label: string, filename: string) {
  downloadBlob(new Blob([buildReportBody(items, brand, label, false)], { type: "application/vnd.ms-excel;charset=utf-8" }), filename);
}

function buildPrintableHtml(items: CcbReceivable[], brand: CcbExportBrand, label: string) {
  return `<!doctype html><html><head><meta charset="utf-8"><title>CCBs em recebimento</title><style>${printStyles()}</style></head><body>${buildReportBody(items, brand, label, true)}<script>window.addEventListener("load",function(){setTimeout(function(){window.print()},100)})</script></body></html>`;
}

function buildReportBody(items: CcbReceivable[], brand: CcbExportBrand, label: string, includePrintStyles: boolean) {
  const total = items.reduce((sum, item) => sum + item.approvedAmount, 0);
  const returned = items.reduce((sum, item) => sum + getCcbReturnedAmount(item), 0);
  return `${includePrintStyles ? "" : `<meta charset="utf-8"><style>${printStyles()}</style>`}
    <main>
      <header class="report-header">
        ${renderPrintBrand(brand)}
        <div>
          <h1>Relatório de CCBs em recebimento</h1>
          <p>${escapeHtml(brand.shortName)} · ${escapeHtml(label)} · Gerado em ${escapeHtml(new Date().toLocaleString("pt-BR"))}</p>
        </div>
      </header>
      <section class="summary-grid">
        <div><strong>${items.length}</strong><span>CCBs</span></div>
        <div><strong>${items.some(item => item.financialDataAvailable === false) ? "Não informado" : escapeHtml(formatCurrency(total))}</strong><span>Valor emprestado</span></div>
        <div><strong>${items.some(item => item.financialDataAvailable === false) ? "Não informado" : escapeHtml(formatCurrency(returned))}</strong><span>Valor recebido</span></div>
      </section>
      <section>
        <h2>Lista exportada</h2>
        <table class="list-table">
          <thead><tr>${columns.map((column) => `<th>${escapeHtml(column)}</th>`).join("")}</tr></thead>
          <tbody>${items.map((item) => `<tr>${itemRow(item).map((value) => `<td>${escapeHtml(value)}</td>`).join("")}</tr>`).join("")}</tbody>
        </table>
      </section>
    </main>`;
}

function renderPrintBrand(brand: CcbExportBrand) {
  const normalized = brand.shortName.toLowerCase();
  if (normalized.includes("lotto") || normalized === "gv8 capital") {
    return `<img class="brand-img" src="${escapeHtml(brand.logoOfficial)}" alt="${escapeHtml(brand.shortName)}" />`;
  }
  return `<span class="brand-g8"><img class="brand-img" src="/logo_g8_white.png" alt="G8Pay" /></span>`;
}

function printStyles() {
  return "body{font-family:Arial,sans-serif;color:#0f172a;margin:24px}main{max-width:1080px;margin:0 auto}.report-header{display:flex;align-items:center;gap:16px;border-bottom:1px solid #e2e8f0;padding-bottom:12px;margin-bottom:14px}.brand-img{max-width:132px;max-height:48px;object-fit:contain}.brand-g8{display:grid;place-items:center;width:136px;height:52px;border-radius:8px;background:#0f172a}.brand-g8 .brand-img{max-width:104px;max-height:36px}.report-header h1{font-size:20px;margin:0 0 4px}.report-header p{margin:0;color:#64748b;font-size:12px}section{break-inside:avoid;border:1px solid #e2e8f0;border-radius:8px;margin:0 0 10px;padding:12px}h2{font-size:13px;margin:0 0 8px}table{width:100%;border-collapse:collapse}th,td{border-top:1px solid #e2e8f0;padding:7px;text-align:left;vertical-align:top;font-size:12px}th{color:#475569;background:#f8fafc}td{font-weight:600;word-break:break-word}.summary-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;border:0;padding:0}.summary-grid div{border:1px solid #e2e8f0;border-radius:8px;padding:9px;background:#f8fafc}.summary-grid strong{display:block;font-size:13px;line-height:1.25}.summary-grid span{display:block;margin-bottom:4px;font-size:10px;color:#64748b;text-transform:uppercase;font-weight:700}.list-table th,.list-table td{font-size:10px}@page{size:A4 landscape;margin:10mm}@media print{body{margin:0}section{margin-bottom:8px;padding:10px}th,td{padding:6px;font-size:10px}.report-header{margin-bottom:10px}}";
}

function formatDate(value: string) {
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("pt-BR").format(date);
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
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase() || "ccbs";
}
