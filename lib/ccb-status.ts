const labels: Record<string, string> = {
  RECEIVED: "Recebida",
  UNDER_REVIEW: "Em análise",
  APPROVED: "Aprovada",
  SIGNATURE_REQUESTED: "Aguardando assinatura",
  SIGNED: "Assinada",
  COMPLETED: "Concluída",
  DISBURSED: "Desembolsada",
  REFUSED: "Recusada",
  REJECTED: "Rejeitada",
  CANCELLED: "Cancelada",
  CANCELED: "Cancelada",
  ERROR: "Erro",
};

export function getCcbStatusLabel(status: string) {
  return labels[status] || status;
}
