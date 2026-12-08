export type CcbReceivableStatus = "active" | "reversed" | "settled" | "delinquent";
export type CcbInstallmentStatus = "paid" | "open" | "overdue" | "reversed";
export type CcbPaymentMethod = "pix" | "boleto" | "ted" | "manual";
export type CcbReversalReason = "document" | "financial";

export type CcbInstallment = {
  id: string;
  number: number;
  dueDate: string;
  amount: number;
  status: CcbInstallmentStatus;
  paidAt?: string | null;
  paidBy?: CcbPaymentMethod | null;
  boletoCode?: string | null;
};

export type CcbReceivable = {
  id: string;
  providerStatus?: string;
  financialDataAvailable?: boolean;
  disbursedCreditAmount?: number;
  ccbNumber: string;
  proposalId: string;
  confirmedProposalId?: string;
  customerName: string;
  taxNumber: string;
  product: string;
  approvedAmount: number;
  disbursedAt: string;
  status: CcbReceivableStatus;
  reversalReason?: CcbReversalReason | null;
  installments: CcbInstallment[];
};



export function getCcbProgress(item: CcbReceivable) {
  const paid = item.installments.filter((installment) => installment.status === "paid").reduce((sum, installment) => sum + installment.amount, 0);
  const total = item.installments.reduce((sum, installment) => sum + installment.amount, 0);
  return total ? Math.round((paid / total) * 100) : 0;
}

export function getCcbReturnedAmount(item: CcbReceivable) {
  return item.installments.filter((installment) => installment.status === "paid").reduce((sum, installment) => sum + installment.amount, 0);
}

export function getCcbPendingAmount(item: CcbReceivable) {
  return item.installments.filter((installment) => installment.status === "open" || installment.status === "overdue").reduce((sum, installment) => sum + installment.amount, 0);
}
export function summarizeCcbReceivables(items: CcbReceivable[]) {
  const installments = items.flatMap((item) => item.installments);
  const generatedAmount = items.reduce((sum, item) => sum + item.approvedAmount, 0);
  const returnedAmount = installments.filter((item) => item.status === "paid").reduce((sum, item) => sum + item.amount, 0);
  const pendingAmount = installments.filter((item) => item.status === "open" || item.status === "overdue").reduce((sum, item) => sum + item.amount, 0);
  const delinquentAmount = installments.filter((item) => item.status === "overdue").reduce((sum, item) => sum + item.amount, 0);
  const delinquencyBuckets = getDelinquencyBuckets(items);
  const reversedDocumentLoans = items.filter((item) => item.status === "reversed" && item.reversalReason === "document").length;
  const reversedFinancialLoans = items.filter((item) => item.status === "reversed" && item.reversalReason === "financial").length;

  return {
    generatedAmount,
    returnedAmount,
    pendingAmount,
    delinquentAmount,
    averageTicket: items.length ? generatedAmount / items.length : 0,
    totalLoans: items.length,
    activeLoans: items.filter((item) => item.status === "active").length,
    reversedLoans: items.filter((item) => item.status === "reversed").length,
    reversedDocumentLoans,
    reversedFinancialLoans,
    delinquentInstallments: installments.filter((item) => item.status === "overdue").length,
    paidInstallments: installments.filter((item) => item.status === "paid").length,
    pendingInstallments: installments.filter((item) => item.status === "open" || item.status === "overdue").length,
    delinquencyBuckets,
  };
}

export function getDelinquencyBuckets(items: CcbReceivable[]) {
  const now = new Date();
  const buckets = {
    from1To30: { label: "1-30 dias", amount: 0, count: 0 },
    from31To90: { label: "31-90 dias", amount: 0, count: 0 },
    over90: { label: "Maior que 90 dias", amount: 0, count: 0 },
  };

  for (const installment of items.flatMap((item) => item.installments)) {
    if (installment.status !== "overdue") continue;
    const days = Math.max(1, Math.floor((now.getTime() - new Date(`${installment.dueDate}T00:00:00-03:00`).getTime()) / 86_400_000));
    const bucket = days <= 30 ? buckets.from1To30 : days <= 90 ? buckets.from31To90 : buckets.over90;
    bucket.amount += installment.amount;
    bucket.count += 1;
  }

  return buckets;
}
